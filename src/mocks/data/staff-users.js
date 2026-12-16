const user = (id, displayName, role) => ({
  id: `usr_${id}`,
  displayName,
  userType: "staff",
  roles: [role],
  active: true,
});

export const staffUsers = [
  user("admin", "Example Admin", "business_admin"),
  user("reception", "Example Reception", "reception"),
  user("preparer", "Example Preparer", "tax_preparer"),
  user("reviewer", "Example Reviewer", "document_reviewer"),
];
