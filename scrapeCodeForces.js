import fsPromises from "fs/promises";
import puppeteer from "puppeteer";

export async function scrapeCodeforcesProblems(target = 500) {
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    args: ["--disable-blink-features=AutomationControlled"],
  });

  const page = await browser.newPage();

  await page.setUserAgent(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
      "AppleWebKit/537.36 (KHTML, like Gecko) " +
      "Chrome/114.0.5735.199 Safari/537.36",
  );

  const problems = [];
  let scraped = 0;
  let pageNumber = 1;

  while (scraped < target) {
    console.log(`\n[Codeforces] Opening problemset page ${pageNumber}...`);

    await page.goto(`https://codeforces.com/problemset/page/${pageNumber}`, {
      waitUntil: "domcontentloaded",
    });

    const links = await page.$$eval(
      "table.problems tr td:nth-of-type(2) > div:first-of-type > a",
      (anchors) => anchors.map((a) => a.href),
    );

    if (links.length === 0) {
      console.log("No more problems found.");
      break;
    }

    for (const link of links) {
      if (scraped >= target) break;

      try {
        console.log(`[${scraped + 1}/${target}] ${link}`);

        await page.goto(link, {
          waitUntil: "domcontentloaded",
        });

        await page.waitForSelector(".problem-statement", {
          timeout: 10000,
        });

        const problem = await page.evaluate(() => {
          const titleElement = document.querySelector(
            ".problem-statement .title",
          );

          const legend = document.querySelector(".problem-statement .legend");

          return {
            title: titleElement
              ? titleElement.textContent.split(". ").slice(1).join(". ")
              : "",

            description: legend
              ? legend.innerText.replace(/\s+/g, " ").trim()
              : "",
          };
        });

        problems.push({
          title: problem.title,
          url: link,
          description: problem.description,
        });

        scraped++;

        // Small delay
        await new Promise((r) => setTimeout(r, 1200));
      } catch (err) {
        console.log(`❌ Failed: ${link}`);
      }
    }

    pageNumber++;
  }

  await fsPromises.mkdir("./problems", { recursive: true });

  await fsPromises.writeFile(
    "./problems/codeforces_problems.json",
    JSON.stringify(problems, null, 2),
  );

  console.log(`\nSaved ${problems.length} problems.`);

  await browser.close();

  return problems;
}

// Allow running directly
if (import.meta.url === `file://${process.argv[1]}`) {
  scrapeCodeforcesProblems(500).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
