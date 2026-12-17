/*
 * Asking a customer to sign the filing authorization of one approved revision.
 * A request and its evidence are separate from the authorization itself: only
 * evidence that staff checked makes a return ready to file.
 *
 * Which form belongs to which service, and who may sign it. Change it here
 * when the owner confirms the forms. GST/HST has no form yet, and Quebec needs
 * one of its own. Those returns cannot be authorized until the owner reviewed
 * what they need. There is no other way around a signature.
 */
export const signatureForms = {
  personal_t1: { form: "t183", signer: "self" },
  corporate_t2: { form: "t183corp", signer: "director" },
};

// Why no form can be requested: "no_form", "quebec" or null.
export const getFormGap = (service, province) =>
  !signatureForms[service] ? "no_form" : province === "QC" ? "quebec" : null;

const current = ["pending", "signed", "verified"];

/*
 * The state shown to staff and customers. `revision` is the approved revision
 * of the case today, or null when nothing is approved. The record keeps what
 * happened, so an old request reads as superseded and is never changed.
 */
export function getSignatureState(request, revision, now = new Date()) {
  const { state, expiresAt } = request;
  if (current.includes(state) && request.revision !== revision)
    return "superseded";
  return state === "pending" && expiresAt <= now.toISOString()
    ? "expired"
    : state;
}

// An electronic signature needs its certificate, and paper its pages and place.
const hasEvidence = ({ method, evidence, signedOn }) =>
  Boolean(signedOn && evidence?.file) &&
  (method === "paper"
    ? evidence.pages > 0 && Boolean(evidence.location)
    : Boolean(evidence.certificate));

/*
 * The only rule that authorizes a return: staff verified complete evidence, on
 * the form of this service, for the approved revision, from someone who may
 * still sign. `province` is that of the customer. The API must check the same
 * before a return is ready to file, and again before it is filed.
 */
export const authorizesFiling = (
  request,
  { service, province, revision, maySign },
) =>
  !getFormGap(service, province) &&
  request.form === signatureForms[service].form &&
  getSignatureState(request, revision) === "verified" &&
  hasEvidence(request) &&
  maySign;
