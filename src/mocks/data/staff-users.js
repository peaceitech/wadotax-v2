const user = (id, displayName, role) => ({
  id: `usr_${id}`,
  displayName,
  email: `${id}@example.com`,
  workPhone: null,
  photoUrl: null,
  userType: "staff",
  roles: [role],
  active: true,
  version: 1,
});

export const staffUsers = [
  user("maya", "Maya Bekele", "business_admin"),
  user("daniel", "Daniel K.", "tax_preparer"),
  user("nora", "Nora A.", "document_reviewer"),
  user("aman", "Aman T.", "reception"),
];

// There is no sign-in yet, so every visitor is this fictional person.
export const currentUserId = "usr_maya";
