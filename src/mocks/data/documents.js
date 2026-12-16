// Details of received files. There are no actual files behind them.
const document = (id, engagementId, fileName, receivedAt) => ({
  id,
  engagementId,
  fileName,
  receivedAt,
});

export const documents = [
  document("doc_1", "eng_1042", "sample-slips.pdf", "2026-12-08T14:10:00Z"),
  document("doc_2", "eng_1041", "sample-slips.pdf", "2026-12-07T16:30:00Z"),
  document(
    "doc_3",
    "eng_1039",
    "sample-statements.pdf",
    "2026-12-05T13:05:00Z",
  ),
  document("doc_4", "eng_1036", "sample-slips.pdf", "2026-12-04T18:45:00Z"),
  document(
    "doc_5",
    "eng_1035",
    "sample-bank-statement.pdf",
    "2026-12-02T15:20:00Z",
  ),
  document("doc_6", "eng_1035", "sample-expenses.pdf", "2026-12-02T15:22:00Z"),
];
