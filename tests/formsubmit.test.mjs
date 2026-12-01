import assert from "node:assert/strict";
import test from "node:test";
import { interpretFormSubmitResponse } from "../js/formsubmit.mjs";

test("accepted delivery: string success true", () => {
  const result = interpretFormSubmitResponse(true, {
    success: "true",
    message: "The form was submitted successfully.",
  });
  assert.deepEqual(result, {
    ok: true,
    pendingActivation: false,
    message: "The form was submitted successfully.",
  });
});

test("accepted delivery: boolean success true", () => {
  const result = interpretFormSubmitResponse(true, { success: true, message: "ok" });
  assert.equal(result.ok, true);
  assert.equal(result.pendingActivation, false);
});

test("activation required is queued, not a customer-facing failure", () => {
  // Exact body returned by FormSubmit on 2026-12-01 for thekneedyloaf@gmail.com
  const body = {
    success: "false",
    message:
      "This form needs Activation. We've sent you an email containing an 'Activate Form' link. Just click it and your form will be actived!",
  };
  const result = interpretFormSubmitResponse(true, body);
  assert.deepEqual(result, {
    ok: true,
    pendingActivation: true,
    message: body.message,
  });
});

test("activation required with boolean false success", () => {
  const result = interpretFormSubmitResponse(true, {
    success: false,
    message: "This form needs Activation. We've sent you an email containing an 'Activate Form' link.",
  });
  assert.equal(result.ok, true);
  assert.equal(result.pendingActivation, true);
});

test("missing Referer is a real rejection", () => {
  const result = interpretFormSubmitResponse(true, {
    success: "false",
    message:
      "Unable to submit form. Make sure you open this page through a web server, FormSubmit will not work in pages browsed as HTML files.",
  });
  assert.equal(result.ok, false);
  assert.equal(result.pendingActivation, false);
});

test("bad email is a real rejection", () => {
  const result = interpretFormSubmitResponse(true, {
    success: "false",
    message: "Check email address. Email address x is not formatted correctly",
  });
  assert.equal(result.ok, false);
});

test("HTTP error is a failure even with a success body", () => {
  const result = interpretFormSubmitResponse(false, {
    success: "true",
    message: "The form was submitted successfully.",
  });
  assert.equal(result.ok, false);
  assert.equal(result.pendingActivation, false);
});

test("empty or malformed body is a failure", () => {
  assert.equal(interpretFormSubmitResponse(true, {}).ok, false);
  assert.equal(interpretFormSubmitResponse(true, null).ok, false);
  assert.equal(interpretFormSubmitResponse(true, { success: "false" }).ok, false);
});
