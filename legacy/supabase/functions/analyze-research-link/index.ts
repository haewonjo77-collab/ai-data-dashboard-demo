// [원본 그대로] 로컬 최종본(배포본 이후 카테고리 필터·제안 기능 추가, 이 버전은 배포하지 않음)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type ResearchQuestion = {
  id: number;
  question_text: string;
  track: string;
};

type MetricDefinition = {
  id: number;
  metric_name: string;
  default_unit: string | null;
  description: string | null;
};

type ResearchCategory = {
  id: number;
  category_name: string;
  description: string | null;
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function extractMeta(html: string, url: string) {
  const title =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] ||
    url;
  const publishedDate =
    html.match(/<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)["']/i)?.[1]?.slice(0, 10) ||
    html.match(/<meta[^>]+name=["']date["'][^>]+content=["']([^"']+)["']/i)?.[1]?.slice(0, 10) ||
    null;
  const sourceName =
    html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    new URL(url).hostname.replace(/^www\./, "");

  return {
    url,
    title: decodeHtml(title.trim()),
    publishedDate,
    sourceName: decodeHtml(sourceName.trim()),
  };
}

function extractReadableText(html: string) {
  return decodeHtml(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  ).slice(0, 60000);
}

function decodeHtml(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function emptyAnalysis(articleInfo: ReturnType<typeof extractMeta>) {
  return { articleInfo, metrics: [], facts: [], suggestions: { categories: [], questions: [], metrics: [], unmappedMetrics: [] } };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "POST only" }, 405);

  try {
    const { url, category } = await req.json();
    if (!url || typeof url !== "string") {
      return jsonResponse({ error: "url is required" }, 400);
    }
    const articleCategory = typeof category === "string" ? category.trim() : "";

    const articleRes = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 ResearchHubBot/1.0",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (!articleRes.ok) {
      return jsonResponse({ error: `article fetch failed: ${articleRes.status}` }, 502);
    }

    const html = await articleRes.text();
    const articleInfo = extractMeta(html, url);
    const articleText = extractReadableText(html);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const openAiKey = Deno.env.get("OPENAI_API_KEY");
    if (!supabaseUrl || !serviceRoleKey || !openAiKey) {
      return jsonResponse(emptyAnalysis(articleInfo));
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    let questionQuery = supabase
      .from("research_questions")
      .select("id, question_text, track")
      .eq("is_active", true)
      .order("track")
      .order("id");
    if (articleCategory) {
      questionQuery = questionQuery.eq("track", articleCategory);
    }

    const [
      { data: questions, error: qError },
      { data: metrics, error: mError },
      { data: categories, error: cError },
    ] = await Promise.all([
      questionQuery,
      supabase
        .from("metric_definitions")
        .select("id, metric_name, default_unit, description")
        .eq("is_active", true)
        .order("metric_name"),
      supabase
        .from("research_categories")
        .select("id, category_name, description")
        .eq("is_active", true)
        .order("category_name"),
    ]);

    if (qError || mError || cError) {
      return jsonResponse({ error: qError?.message || mError?.message || cError?.message }, 500);
    }

    const researchQuestions = (questions || []) as ResearchQuestion[];
    const metricDefinitions = (metrics || []) as MetricDefinition[];
    const researchCategories = (categories || []) as ResearchCategory[];
    if (researchQuestions.length === 0 || metricDefinitions.length === 0) {
      return jsonResponse(emptyAnalysis(articleInfo));
    }

    const prompt = [
      "You analyze a news/research article for a Korean internal research dashboard.",
      "Return only JSON. Do not include markdown.",
      "Strict rules:",
      "- Separate article metadata, numeric metrics, and objective fact statements.",
      "- Extract only metrics explicitly stated in the article text.",
      "- Do not estimate, infer, calculate, interpolate, or force a metric to fit.",
      "- A metric must use one of the provided metricDefinitionId values.",
      "- A fact must be paraphrased, objective, and tied to one provided researchQuestionId.",
      "- Do not include personal interpretation, causal explanation, recommendation, or prediction.",
      "- If nothing answers the active research questions, return empty arrays.",
      "- If the article clearly contains a useful category, research question, or metric that is not in the active lists, do not create it as confirmed data. Put it only in suggestions.",
      "- Before suggesting a new category, question, or metric, compare it with active items that may overlap semantically. If there is overlap, include the similar existing item ids/names so the reviewer can reuse an existing item.",
      "- Unmapped metrics may include explicit numeric values from the article only when no allowed metric definition fits. They are suggestions and must not be mixed into metrics[].",
      "",
      "Active categories:",
      JSON.stringify(researchCategories),
      "",
      "Active research questions:",
      JSON.stringify(researchQuestions),
      "",
      "Article category used to filter active research questions:",
      articleCategory || "(none provided)",
      "",
      "Allowed metric definitions:",
      JSON.stringify(metricDefinitions),
      "",
      "Article metadata extracted by crawler:",
      JSON.stringify(articleInfo),
      "",
      "Article text:",
      articleText,
      "",
      "Required JSON shape:",
      JSON.stringify({
        articleInfo: {
          url: articleInfo.url,
          title: articleInfo.title,
          publishedDate: articleInfo.publishedDate,
          sourceName: articleInfo.sourceName,
        },
        metrics: [
          {
            metricDefinitionId: 0,
            value: 0,
            unit: "",
            observedDate: "YYYY-MM-DD or null",
            researchQuestionId: 0,
          },
        ],
        facts: [{ statement: "", researchQuestionId: 0 }],
        suggestions: {
          categories: [{ name: "", reason: "", similarExistingCategoryIds: [0], similarExistingCategoryNames: [""] }],
          questions: [{ questionText: "", category: articleCategory || "", reason: "", similarExistingQuestionIds: [0], similarExistingQuestionTexts: [""] }],
          metrics: [{ metricName: "", defaultUnit: "", description: "", reason: "", similarExistingMetricIds: [0], similarExistingMetricNames: [""] }],
          unmappedMetrics: [
            {
              metricName: "",
              value: 0,
              unit: "",
              observedDate: "YYYY-MM-DD or null",
              researchQuestionId: 0,
              similarExistingMetricIds: [0],
              similarExistingMetricNames: [""],
            },
          ],
        },
      }),
    ].join("\n");

    const aiRes = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini",
        input: prompt,
      }),
    });

    if (!aiRes.ok) {
      return jsonResponse(emptyAnalysis(articleInfo));
    }

    const aiJson = await aiRes.json();
    const outputText =
      aiJson.output_text ||
      aiJson.output?.flatMap((item: { content?: Array<{ text?: string }> }) => item.content || [])
        ?.map((content: { text?: string }) => content.text || "")
        ?.join("") ||
      "";

    const parsed = JSON.parse(outputText);
    return jsonResponse({
      articleInfo: {
        url: articleInfo.url,
        title: parsed.articleInfo?.title || articleInfo.title,
        publishedDate: parsed.articleInfo?.publishedDate || articleInfo.publishedDate,
        sourceName: parsed.articleInfo?.sourceName || articleInfo.sourceName,
      },
      metrics: Array.isArray(parsed.metrics) ? parsed.metrics : [],
      facts: Array.isArray(parsed.facts) ? parsed.facts : [],
      suggestions: {
        categories: Array.isArray(parsed.suggestions?.categories) ? parsed.suggestions.categories : [],
        questions: Array.isArray(parsed.suggestions?.questions) ? parsed.suggestions.questions : [],
        metrics: Array.isArray(parsed.suggestions?.metrics) ? parsed.suggestions.metrics : [],
        unmappedMetrics: Array.isArray(parsed.suggestions?.unmappedMetrics) ? parsed.suggestions.unmappedMetrics : [],
      },
    });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "unknown error" }, 500);
  }
});
