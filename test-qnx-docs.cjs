
const { getQnxDocumentation } = require("./backend/qnx-docs.cjs");

async function main() {
  console.log("Testing ATORIAN QNX Documentation Quality...\n");

  const documents = await getQnxDocumentation();
  const duplicateCheck = documents.find(
  doc => doc.title === "Glossary" &&
  doc.content.length === 31751
);

console.log("\nMERGED GLOSSARY SOURCES:");
console.log(duplicateCheck?.sourceUrls);
  const glossary = documents.filter(doc =>
  doc.title.toLowerCase().includes("glossary")
);

console.log("\nGLOSSARY DUPLICATE CHECK");
console.log("========================");

for (const doc of glossary) {
  console.log("Title:", doc.title);
  console.log("Characters:", doc.content.length);
  console.log("URL:", doc.url);
}

if (glossary.length >= 2) {
  console.log(
    "\nFirst two glossary contents identical:",
    glossary[0].content === glossary[1].content
  );
}

  const substantial = documents.filter(doc => doc.content.length >= 1000);
  const medium = documents.filter(
    doc => doc.content.length >= 500 && doc.content.length < 1000
  );
  const short = documents.filter(doc => doc.content.length < 500);

  console.log("\nDOCUMENTATION QUALITY REPORT");
  console.log("============================");
  console.log("Total documents:", documents.length);
  console.log("Substantial (1000+ chars):", substantial.length);
  console.log("Medium (500–999 chars):", medium.length);
  console.log("Short (under 500 chars):", short.length);

  console.log("\nTOP 20 SUBSTANTIAL DOCUMENTS");
  console.log("============================");

  substantial
    .sort((a, b) => b.content.length - a.content.length)
    .slice(0, 20)
    .forEach((doc, index) => {
      console.log(`\n${index + 1}. ${doc.title}`);
      console.log("Characters:", doc.content.length);
      console.log("URL:", doc.url);
    });
}

main().catch(error => {
  console.error("TEST FAILED:", error.message);
  process.exitCode = 1;
});
