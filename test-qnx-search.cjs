
const { searchQnxDocuments } = require("./backend/qnx-docs.cjs");

async function main() {
  const queries = [
    "QNX process management",
    "QNX memory management",
    "QNX message passing"
  ];

  for (const query of queries) {
    console.log("\n================================");
    console.log("SEARCH:", query);
    console.log("================================");

    const results = await searchQnxDocuments(query, 5);

    if (results.length === 0) {
      console.log("No relevant documents found.");
      continue;
    }

    results.forEach((doc, index) => {
      console.log(`\n${index + 1}. ${doc.title}`);
      console.log("Score:", doc.score);
      console.log("Matched terms:", doc.matchedTerms.join(", "));
      console.log("Source:", doc.url);
      console.log("Content:", doc.content.slice(0, 350));
    });
  }
}

main().catch(error => {
  console.error("SEARCH TEST FAILED:", error.message);
  process.exitCode = 1;
});
