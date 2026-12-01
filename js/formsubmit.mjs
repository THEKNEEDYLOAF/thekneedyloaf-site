// FormSubmit's /ajax/ endpoint answers with HTTP 200 and a JSON body even
// when the Content-Type is text/html. success is a string: "true" or "false".

export function isFormSubmitSuccess(success) {
  return success === true || success === "true";
}

export function isFormSubmitFailure(success) {
  return success === false || success === "false";
}

export function isActivationRequiredMessage(message) {
  const text = String(message || "").toLowerCase();
  if (!text) return false;
  return (
    text.includes("needs activation") ||
    text.includes("activate form") ||
    text.includes("actived") ||
    text.includes("confirm the form") ||
    text.includes("confirm your email")
  );
}

/**
 * Decide whether a FormSubmit ajax response means the order was accepted
 * (delivered, or queued until the inbox is activated) or truly rejected.
 *
 * @param {boolean} httpOk
 * @param {object} body parsed JSON, or {} if parsing failed
 * @returns {{ ok: boolean, pendingActivation: boolean, message: string }}
 */
export function interpretFormSubmitResponse(httpOk, body) {
  const payload = body && typeof body === "object" ? body : {};
  const message = payload.message == null ? "" : String(payload.message);
  if (!httpOk) {
    return { ok: false, pendingActivation: false, message };
  }
  if (isFormSubmitSuccess(payload.success)) {
    return { ok: true, pendingActivation: false, message };
  }
  // First submission to a new address: FormSubmit holds the order and emails
  // an Activate Form link. Official help: submissions are kept for 30 days
  // and delivered once the form is confirmed.
  if (isFormSubmitFailure(payload.success) && isActivationRequiredMessage(message)) {
    return { ok: true, pendingActivation: true, message };
  }
  return { ok: false, pendingActivation: false, message };
}
