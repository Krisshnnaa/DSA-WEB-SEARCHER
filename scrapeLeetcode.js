import fsPromises from "fs/promises";

const GRAPHQL_URL = "https://leetcode.com/graphql";

const HEADERS = {
  "Content-Type": "application/json",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.5735.199 Safari/537.36",
  Referer: "https://leetcode.com/problemset/",
};

// Strips LeetCode's HTML-formatted description down to plain text
function stripHtml(html) {
  if (!html) return "";
  return html
    .replace(/<sup>/g, "^")
    .replace(/<\/sup>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function graphqlRequest(query, variables) {
  const res = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    throw new Error(`GraphQL request failed: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();

  if (json.errors) {
    throw new Error(`GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  return json.data;
}

async function fetchProblemList(target) {
  const query = `
    query problemsetQuestionList($categorySlug: String, $limit: Int, $skip: Int, $filters: QuestionListFilterInput) {
      problemsetQuestionList: questionList(
        categorySlug: $categorySlug
        limit: $limit
        skip: $skip
        filters: $filters
      ) {
        total: totalNum
        questions: data {
          frontendQuestionId: questionFrontendId
          title
          titleSlug
          difficulty
          acRate
          paidOnly: isPaidOnly
          topicTags {
            name
            slug
          }
        }
      }
    }
  `;

  const allProblems = [];
  const batchSize = 100;

  for (let skip = 0; skip < target; skip += batchSize) {
    console.log(`Fetching ${skip + 1} - ${Math.min(skip + batchSize, target)}`);

    const variables = {
      categorySlug: "",
      skip,
      limit: Math.min(batchSize, target - skip),
      filters: {},
    };

    const data = await graphqlRequest(query, variables);

    allProblems.push(...data.problemsetQuestionList.questions);

    // Stop if no more problems exist
    if (data.problemsetQuestionList.questions.length < batchSize) {
      break;
    }
  }

  return allProblems;
}

async function fetchQuestionContent(titleSlug) {
  const query = `
    query questionContent($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        content
      }
    }
  `;

  const data = await graphqlRequest(query, { titleSlug });
  return data.question?.content ?? null;
}

export async function scrapeLeetcodeProblems(target = 500) {
  console.log(`[LeetCode] Fetching problem list (top ${target})...`);
  const problems = await fetchProblemList(target);

  const problemsWithDescriptions = [];

  for (const problem of problems) {
    const { title, titleSlug, frontendQuestionId, difficulty, topicTags } =
      problem;

    if (problem.paidOnly) {
      console.log(`[LeetCode] Skipping paid-only problem: ${title}`);
      continue;
    }

    try {
      console.log(
        `[LeetCode] Fetching description for #${frontendQuestionId} ${title}...`,
      );
      const rawContent = await fetchQuestionContent(titleSlug);
      const description = stripHtml(rawContent);

      problemsWithDescriptions.push({
        id: frontendQuestionId,
        title,
        url: `https://leetcode.com/problems/${titleSlug}/`,
        difficulty,
        tags: topicTags.map((t) => t.name),
        description,
      });

      // Small delay to be polite / avoid rate limiting
      await new Promise((r) => setTimeout(r, 300));
    } catch (err) {
      console.error(
        `[LeetCode] Error fetching description for ${title}:`,
        err.message,
      );
    }
  }

  await fsPromises.mkdir("./problems", { recursive: true });
  await fsPromises.writeFile(
    "./problems/leetcode_problems.json",
    JSON.stringify(problemsWithDescriptions, null, 2),
  );

  console.log(
    `[LeetCode] Done. Saved ${problemsWithDescriptions.length} problems to ./problems/leetcode_problems.json`,
  );

  return problemsWithDescriptions;
}

// Allows running this file directly: node scrapeLeetcode.js
if (import.meta.url === `file://${process.argv[1]}`) {
  scrapeLeetcodeProblems(500).catch((err) => {
    console.error("[LeetCode] Fatal error:", err);
    process.exit(1);
  });
}
