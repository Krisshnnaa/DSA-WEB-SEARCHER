import { scrapeLeetcodeProblems } from "./scrapeLeetcode.js";
import { scrapeCodeforcesProblems } from "./scrapeCodeforces.js";

async function main() {
  const target = 110;

  //   await scrapeLeetcodeProblems(target);
  await scrapeCodeforcesProblems(target);

  console.log(
    "\nAll done. Check ./problems/leetcode_problems.json and ./problems/codeforces_problems.json",
  );
}

main().catch((err) => {
  console.error("Fatal error in runAll:", err);
  process.exit(1);
});
