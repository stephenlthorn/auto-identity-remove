/**
 * test/brokers-drift-2026-12.test.js
 *
 * The weekly health check opened drift issues #26-#35 (2026-11-30). Each page
 * was loaded again by hand on 2026-12-05 and the definitions follow what the
 * sites show now:
 *
 *   CheckPeople     a "Suppression Center": email + a consent box, then a
 *                   verification email. The name fields on the page belong to
 *                   the hidden search bar, not the opt-out.
 *   SocialCatfish   the request form split the full name into first / last.
 *   PrivateRecords  two forms on one page; the removal form (?type=removal) is
 *                   the one that takes a listing off the site.
 *   InfoTracer      the opt-out page has no form any more; removal is by email
 *                   to privacy@infotracer.com.
 *   PeopleSmart, Acxiom, LexisNexis, Epsilon, DataAxle
 *                   moved to portals the direct-form runner cannot drive
 *                   (bot challenge, OneTrust multi-step, CAPTCHA, required street
 *                   address and phone): now `manual`, with the steps in `notes`.
 *   Oracle Data Cloud  Oracle Advertising shut down (Sep 2024); the opt-out host
 *                   redirects to an end-of-life page. Removed.
 */

'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const brokers = require('../brokers');

const PERSON = {
  firstName: 'Jane', lastName: 'Sample', fullName: 'Jane Sample',
  email: 'jane@example.com', city: 'Austin', state: 'TX', zip: '73301', country: 'US',
};
const find = (name) => brokers.forPerson(PERSON).find(b => b.name === name);

test('CheckPeople opts out by email through the Suppression Center', () => {
  const b = find('CheckPeople');
  assert.equal(b.method, 'direct-form');
  assert.equal(b.optOutUrl, 'https://checkpeople.com/opt-out');
  assert.deepEqual(b.formFields, { '#requestorEmail': 'jane@example.com' });
  assert.equal(b.preClickSelector, 'label.cp-auto-optout__checkbox-container:has(#acknowledge)');
  assert.equal(b.submitSelector, 'button[type="submit"]:has-text("Continue")');
});

test('SocialCatfish fills first name, last name, email and state', () => {
  const b = find('SocialCatfish');
  assert.equal(b.optOutUrl, 'https://socialcatfish.com/opt-out/?id=request_optout');
  assert.deepEqual(b.formFields, {
    '#first-name': 'Jane', '#last-name': 'Sample', '#email': 'jane@example.com', '#ccpa_state': 'TX',
  });
  assert.equal(b.submitSelector, 'button[type="submit"]:has-text("Submit Now")');
  assert.equal(b.captchaLikely, true);
});

test('PrivateRecords uses the removal form, not the sale opt-out', () => {
  const b = find('PrivateRecords');
  assert.equal(b.optOutUrl, 'https://www.privaterecords.net/api/helper/optOutLight/search?type=removal');
  assert.deepEqual(b.formFields, {
    '#first': 'Jane', '#last': 'Sample', '#city': 'Austin', '#zip': '73301', '#state': 'TX', '#contact-email': 'jane@example.com',
  });
  assert.equal(b.submitSelector, '#submit-btn');
});

test('InfoTracer is an email broker and takes no noise', () => {
  const b = find('InfoTracer');
  assert.equal(b.method, 'email');
  assert.equal(b.emailTo, 'privacy@infotracer.com');
  assert.equal(b.acceptsBogus, undefined);
  assert.equal(b.formFields, undefined);
});

const MANUAL = {
  PeopleSmart: 'https://www.peoplesmart.com/svc/optout/search/contact_optouts',
  Acxiom: 'https://www.acxiom.com/optout/',
  LexisNexis: 'https://consumer.risk.lexisnexis.com/optrequest',
  Epsilon: 'https://legal.epsilon.com/dsr/',
  DataAxle: 'https://www.data-axle.com/privacy-rights-request/',
};

for (const [name, url] of Object.entries(MANUAL)) {
  test(`${name} is manual, opens ${url} and says what to do there`, () => {
    const b = find(name);
    assert.equal(b.method, 'manual');
    assert.equal(b.optOutUrl, url);
    assert.equal(b.formFields, undefined);
    assert.equal(b.submitSelector, undefined);
    assert.equal(typeof b.notes, 'string');
    assert.ok(b.notes.length > 40, `${name} needs instructions in notes`);
  });
}

test('Oracle Data Cloud is gone: Oracle Advertising shut down', () => {
  assert.equal(find('Oracle Data Cloud'), undefined);
});

// The 2026-12-07 check opened #37-#39. All three sites moved to the same
// two-step template USPhonebook already uses: first name, last name, email and
// an "I authorize" box, a CAPTCHA, then a link by email to the real form.

test('FastPeopleSearch asks for the subject, first and last name, email and consent', () => {
  const b = find('FastPeopleSearch');
  assert.equal(b.optOutUrl, 'https://www.fastpeoplesearch.com/optout');
  assert.deepEqual(b.formFields, {
    '#optout-start select[name="am"]': 'subject',
    '#firstname': 'Jane',
    '#lastname': 'Sample',
    '#optout-start #email': 'jane@example.com',
    '#optout-start input[name="legal"]': 'yes',
  });
  assert.equal(b.submitSelector, '#optout-start button[type="submit"]');
  assert.equal(b.captchaLikely, true);
});

test('PeopleSearchNow uses the subject fields and takes no noise', () => {
  const b = find('PeopleSearchNow');
  assert.equal(b.optOutUrl, 'https://www.peoplesearchnow.com/opt-out');
  assert.deepEqual(b.formFields, {
    '#subject-firstname': 'Jane',
    '#subject-lastname': 'Sample',
    '#subject-email': 'jane@example.com',
    '#agreement': 'yes',
  });
  assert.equal(b.submitSelector, '#BRP');
  assert.equal(b.captchaLikely, true);
  assert.equal(b.acceptsBogus, undefined);
});

test('SmartBackgroundChecks uses the /remove form', () => {
  const b = find('SmartBackgroundChecks');
  assert.equal(b.optOutUrl, 'https://www.smartbackgroundchecks.com/remove');
  assert.deepEqual(b.formFields, {
    '#subject_fn': 'Jane',
    '#subject_ln': 'Sample',
    '#subject_email': 'jane@example.com',
    '#confirm_authorize': 'yes',
  });
  assert.equal(b.submitSelector, 'form:has(#subject_fn) button[type="submit"]');
  assert.equal(b.captchaLikely, true);
});
