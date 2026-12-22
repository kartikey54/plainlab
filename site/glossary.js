// Plain-language notes for common lab tests, keyed by LOINC code, with a name fallback.
// General information only. Every line says what the test measures; none says what a
// result means for a particular person. That is for the person's clinician.

export const GLOSSARY = Object.freeze({
  "2345-7": { name: "Glucose (blood sugar)", about: "Sugar in the blood. It rises after eating and is tightly controlled by the body.", high: "Higher than the lab's usual range. One reading does not make a diagnosis, so ask whether it was taken fasting.", low: "Lower than the lab's usual range. Ask a clinician if you feel shaky, sweaty or faint." },
  "2823-3": { name: "Potassium", about: "A mineral that helps nerves and the heart work. Too much or too little matters.", high: "Higher than the lab's usual range. Potassium affects the heart, so ask the clinic soon, not at the next routine visit, whether a repeat test is needed.", low: "Lower than the lab's usual range. Some medicines and fluid loss can lower it." },
  "2951-2": { name: "Sodium", about: "A mineral that helps balance water in the body.", high: "Higher than the lab's usual range. Often linked to not drinking enough fluid.", low: "Lower than the lab's usual range. A clinician should look at the cause." },
  "38483-4": { name: "Creatinine", about: "A waste product the kidneys clear. Doctors use it to estimate kidney function.", high: "Higher than the lab's usual range. This can point to the kidneys working harder; ask for a follow-up.", low: "Lower than the lab's usual range. Often not a concern on its own." },
  "3094-0": { name: "Urea nitrogen (BUN)", about: "Another waste product the kidneys clear.", high: "Higher than the lab's usual range. Dehydration is a common reason.", low: "Lower than the lab's usual range. Often not a concern on its own." },
  "17856-6": { name: "Hemoglobin A1c", about: "Average blood sugar over about the last three months.", high: "Higher than the lab's usual range. Ask what target is right for you.", low: "Lower than the lab's usual range." },
  "4548-4": { name: "Hemoglobin A1c", about: "Average blood sugar over about the last three months.", high: "Higher than the lab's usual range. Ask what target is right for you.", low: "Lower than the lab's usual range." },
  "718-7": { name: "Hemoglobin", about: "The protein in red blood cells that carries oxygen.", high: "Higher than the lab's usual range.", low: "Lower than the lab's usual range. Low hemoglobin is called anemia; a clinician can look for the cause." },
  "6690-2": { name: "White blood cell count", about: "Cells that fight infection.", high: "Higher than the lab's usual range. Infection is a common reason.", low: "Lower than the lab's usual range." },
  "777-3": { name: "Platelet count", about: "Cell fragments that help blood clot.", high: "Higher than the lab's usual range.", low: "Lower than the lab's usual range. Ask about bruising or bleeding." },
  "2093-3": { name: "Total cholesterol", about: "A fat in the blood. Some is needed; too much raises heart risk over time.", high: "Higher than the lab's usual range. Diet, activity and sometimes medicine can help.", low: "Lower than the lab's usual range." },
  "2085-9": { name: "HDL cholesterol (the 'good' kind)", about: "Helps carry cholesterol away from the blood vessels.", high: "Higher than the lab's usual range. Usually fine.", low: "Lower than the lab's usual range. Activity can help raise it." },
  "13457-7": { name: "LDL cholesterol (the 'bad' kind)", about: "The cholesterol that can build up in blood vessel walls.", high: "Higher than the lab's usual range. Ask about your heart risk.", low: "Lower than the lab's usual range. Usually fine." },
  "2571-8": { name: "Triglycerides", about: "A type of fat in the blood, raised by sugar, alcohol and some foods.", high: "Higher than the lab's usual range. It is higher after a meal.", low: "Lower than the lab's usual range. Usually fine." },
  "3016-3": { name: "TSH (thyroid hormone signal)", about: "A signal from the brain telling the thyroid how hard to work.", high: "Higher than the lab's usual range. A clinician may check the thyroid.", low: "Lower than the lab's usual range. A clinician may check the thyroid." },
});

const BY_NAME = [
  [/glucose/i, "2345-7"], [/potassium/i, "2823-3"], [/sodium/i, "2951-2"], [/creatinine/i, "38483-4"],
  [/^k$/i, "2823-3"], [/^na$/i, "2951-2"], [/^(a1c|hba1c)$/i, "17856-6"], [/^(glu|bg)$/i, "2345-7"], [/^(hgb|hb)$/i, "718-7"],
  [/^(wbc)$/i, "6690-2"], [/^(plt)$/i, "777-3"], [/^(bun)$/i, "3094-0"], [/^(cr|creat)$/i, "38483-4"], [/^(tg|trig)$/i, "2571-8"],
  [/hemoglobin a1c|hba1c/i, "17856-6"], [/hemoglobin/i, "718-7"], [/platelet/i, "777-3"],
  [/leukocytes|white blood/i, "6690-2"], [/ldl/i, "13457-7"], [/hdl/i, "2085-9"],
  [/triglycer/i, "2571-8"], [/cholesterol/i, "2093-3"], [/tsh|thyrotropin/i, "3016-3"],
];

/**
 * Find the plain-language entry for a test.
 *
 * :param code: The test code (OBX-3.1), such as a LOINC code.
 * :param name: The test name (OBX-3.2).
 * :return: The glossary entry, or null.
 */
export function explain(code, name) {
  if (GLOSSARY[code]) {
    return GLOSSARY[code];
  }
  if (/non[- ]?hdl|vldl/i.test(name || "")) {
    return null;
  }
  const hit = BY_NAME.find(([re]) => re.test(name || ""));
  return hit ? GLOSSARY[hit[1]] : null;
}
