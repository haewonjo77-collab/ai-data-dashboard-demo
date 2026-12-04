"""
[정제본] 원본 CSV를 적재용 JSON으로 바꾸는 전처리 스크립트의 핵심 로직입니다.
원본에는 서비스의 실제 어휘와 수치가 코드에 들어 있어, 공개본은 처리 방식만 남기고
어휘를 가상 값으로 바꿨습니다. 원본 데이터 파일은 포함하지 않습니다.

해결한 문제: UTF-8 바이트가 Latin-1로 잘못 해석되고 0x80-0x9F 구간 바이트가 사라진
CSV. 손실이 있어 역변환할 수 없으므로, 원본 화면에서 확인한 닫힌 어휘 목록을 같은
방식으로 "깨뜨려서" 대조합니다. 목록에 없는 값은 추측하지 않고 [미확인]으로 남깁니다.
"""
import csv
import json
import os
import re

RAW_DIR = os.path.join(os.path.dirname(__file__), "data", ".raw")
OUT_DIR = os.path.join(os.path.dirname(__file__), "data")


def corrupt(s: str) -> str:
    r1 = s.encode("utf-8").decode("latin1")
    filtered = "".join(c for c in r1 if not (0x80 <= ord(c) <= 0x9F))
    return filtered.replace("\xa0", " ")


# 가상 어휘 예시
TERMS = ["대한민국", "일본", "베트남", "기록 화면", "서재", "통계"]
DECODE = {corrupt(term): term for term in TERMS}
UNRESOLVED = {}


def decode_field(raw: str) -> str:
    if raw in DECODE:
        return DECODE[raw]
    UNRESOLVED[raw] = UNRESOLVED.get(raw, 0) + 1
    return f"[미확인:{raw}]"


def build_visit_daily(path, count_field):
    rows = []
    with open(path, encoding="utf-8") as f:
        reader = csv.reader(f)
        next(reader)
        for date_raw, page_raw, count in reader:
            # "2026. 10. 1." 형식을 ISO 날짜로 정규화
            y, m, d = [p for p in date_raw.replace(".", " ").split() if p][:3]
            rows.append({
                "visit_date": f"{y}-{m.zfill(2)}-{d.zfill(2)}",
                "page_name": decode_field(page_raw),
                count_field: int(count),
            })
    return rows


def merge_visit_daily(pageviews, users):
    """날짜+화면명 기준으로 조회 수 CSV와 사용자 수 CSV를 한 표로 합칩니다."""
    by_key = {}
    for source, field in ((pageviews, "pageview_count"), (users, "user_count")):
        for r in source:
            key = (r["visit_date"], r["page_name"])
            row = by_key.setdefault(key, {"visit_date": key[0], "page_name": key[1],
                                          "pageview_count": None, "user_count": None})
            row[field] = r[field]
    return list(by_key.values())


def build_user_feedback():
    """UTF-8이 정상인 피드백 CSV는 형 변환만 합니다. 원본 행 순번을 남겨 중복을 추적합니다."""
    path = os.path.join(RAW_DIR, "user_feedback.csv")
    if not os.path.exists(path):
        return None
    rows = []
    with open(path, encoding="utf-8") as f:
        reader = csv.reader(f)
        next(reader)
        for i, (date_raw, title, content, score) in enumerate(reader):
            y, m, d = [p for p in re.split(r"[.\s]+", date_raw.strip()) if p][:3]
            rows.append({"submitted_at": f"{y}-{m.zfill(2)}-{d.zfill(2)}", "title": title.strip(),
                         "content": content.strip() or None, "vote_count": int(score), "source_row_index": i})
    return rows


def write_json(name, rows):
    with open(os.path.join(OUT_DIR, f"{name}.json"), "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=2)
    print(f"{name}: {len(rows)} rows")


if __name__ == "__main__":
    os.makedirs(OUT_DIR, exist_ok=True)
    views = build_visit_daily(os.path.join(RAW_DIR, "daily_pageviews.csv"), "pageview_count")
    users = build_visit_daily(os.path.join(RAW_DIR, "daily_users.csv"), "user_count")
    write_json("page_visit_daily", merge_visit_daily(views, users))
    feedback = build_user_feedback()
    if feedback is not None:
        write_json("user_feedback", feedback)
    if UNRESOLVED:
        print("확인이 필요한 라벨:", len(UNRESOLVED), "종류")
