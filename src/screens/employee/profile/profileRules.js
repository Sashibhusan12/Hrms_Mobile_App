/* Phone checks for "Edit my details". They follow the API rules (ProfileValidation.cs, same as the website);
   the API still checks everything and its errors[] are shown as they come. */

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
export const ADDRESS_TYPES = ["Current", "Permanent", "Other"];
export const MAX_ADDRESSES = 2;
export const MAX_CONTACTS = 3;

const LIMITS = { address1: 200, address2: 200, city: 100, state: 100, country: 100, contactName: 150, relationship: 100, email: 150 };

const trim = (v) => (v === null || v === undefined ? "" : String(v).trim());

/** "98765 43210" → "9876543210", or null when not valid. */
export const normalizeMobile = (v) => {
  const x = trim(v).replace(/[\s\-.()]/g, "");
  if (!x || x.length > 20) return null;
  return /^[0-9]{10}$/.test(x) || /^\+[1-9][0-9]{6,14}$/.test(x) ? x : null;
};

export const isEmail = (v) => {
  const x = trim(v);
  return !!x && x.length <= LIMITS.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x);
};

const isIndia = (country) => {
  const c = trim(country).toLowerCase();
  return !c || c === "india" || c === "in";
};

const tooLong = (errors, label, value, max) => {
  if (trim(value).length > max) errors.push(`${label} can be up to ${max} characters.`);
};

export const emptyAddress = () => ({ addressType: "Current", address1: "", address2: "", city: "", state: "", country: "India", pincode: "" });
export const emptyContact = () => ({ contactName: "", relationship: "", mobile: "", email: "" });

/** Form values from the GET profile answer. */
export const formFromProfile = (p = {}) => ({
  mobile: p.mobile || "",
  personalEmail: p.personalEmail || "",
  bloodGroup: p.bloodGroup || "",
  addresses: (p.addresses || []).slice(0, MAX_ADDRESSES).map((a) => ({
    addressType: ADDRESS_TYPES.includes(a.addressType) ? a.addressType : "Other",
    address1: a.address1 || "", address2: a.address2 || "", city: a.city || "",
    state: a.state || "", country: a.country || "", pincode: a.pincode || "",
  })),
  emergencyContacts: (p.emergencyContacts || []).slice(0, MAX_CONTACTS).map((c) => ({
    contactName: c.contactName || "", relationship: c.relationship || "", mobile: c.mobile || "", email: c.email || "",
  })),
});

const cleanAddress = (a) => ({
  addressType: a.addressType,
  address1: trim(a.address1), address2: trim(a.address2), city: trim(a.city),
  state: trim(a.state), country: trim(a.country), pincode: trim(a.pincode).replace(/\s/g, ""),
});
const cleanContact = (c) => ({ contactName: trim(c.contactName), relationship: trim(c.relationship), mobile: trim(c.mobile), email: trim(c.email) });

/**
 * Checks the form and builds the PUT body with only the changed, editable fields.
 * → { errors: string[], body: object|null } (body null = nothing changed).
 */
export const buildUpdate = (form, original, editable = []) => {
  const can = (f) => editable.includes(f);
  const errors = [];
  const body = {};

  if (can("mobile")) {
    const now = trim(form.mobile);
    if (now !== trim(original.mobile)) {
      if (!now) errors.push("Enter your mobile number. It cannot be empty.");
      else if (!normalizeMobile(now)) errors.push("Mobile number must be 10 digits, or + and the country code (for example +971501234567).");
      else body.mobile = now;
    }
  }

  if (can("personalEmail")) {
    const now = trim(form.personalEmail);
    if (now !== trim(original.personalEmail)) {
      if (now && !isEmail(now)) errors.push(`Personal email is not valid (up to ${LIMITS.email} characters).`);
      else body.personalEmail = now; // "" clears it
    }
  }

  if (can("bloodGroup") && form.bloodGroup !== (original.bloodGroup || "")) {
    if (form.bloodGroup && !BLOOD_GROUPS.includes(form.bloodGroup)) errors.push("Choose a blood group from the list.");
    else body.bloodGroup = form.bloodGroup; // "" clears it
  }

  if (can("addresses")) {
    const list = form.addresses.map(cleanAddress);
    if (JSON.stringify(list) !== JSON.stringify(original.addresses.map(cleanAddress))) {
      if (list.length > MAX_ADDRESSES) errors.push(`You can save up to ${MAX_ADDRESSES} addresses.`);
      list.forEach((a, i) => {
        const n = `Address ${i + 1}`;
        if (!ADDRESS_TYPES.includes(a.addressType)) errors.push(`${n}: address type must be Current, Permanent or Other.`);
        if (!a.address1) errors.push(`${n}: enter the address line 1.`);
        tooLong(errors, `${n}: address line 1`, a.address1, LIMITS.address1);
        tooLong(errors, `${n}: address line 2`, a.address2, LIMITS.address2);
        tooLong(errors, `${n}: city`, a.city, LIMITS.city);
        tooLong(errors, `${n}: state`, a.state, LIMITS.state);
        tooLong(errors, `${n}: country`, a.country, LIMITS.country);
        if (a.pincode) {
          if (isIndia(a.country)) {
            if (!/^[0-9]{6}$/.test(a.pincode)) errors.push(`${n}: PIN code must be 6 digits.`);
          } else if (!/^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/.test(a.pincode)) {
            errors.push(`${n}: postal code is not valid.`);
          }
        }
      });
      body.addresses = list;
    }
  }

  if (can("emergencyContacts")) {
    const list = form.emergencyContacts.map(cleanContact);
    if (JSON.stringify(list) !== JSON.stringify(original.emergencyContacts.map(cleanContact))) {
      if (list.length > MAX_CONTACTS) errors.push(`You can save up to ${MAX_CONTACTS} emergency contacts.`);
      list.forEach((c, i) => {
        const n = `Emergency contact ${i + 1}`;
        if (!c.contactName) errors.push(`${n}: enter the name.`);
        tooLong(errors, `${n}: name`, c.contactName, LIMITS.contactName);
        tooLong(errors, `${n}: relationship`, c.relationship, LIMITS.relationship);
        if (!normalizeMobile(c.mobile)) errors.push(`${n}: mobile number must be 10 digits, or + and the country code.`);
        if (c.email && !isEmail(c.email)) errors.push(`${n}: email is not valid.`);
      });
      body.emergencyContacts = list;
    }
  }

  return { errors, body: Object.keys(body).length ? body : null };
};
