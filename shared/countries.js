// Where a dog can come from without a rabies blood test when entering the EU.
// Source: Annexes I and II of Implementing Regulation (EU) 2026/636 of 20 March 2026, plus
// Montenegro and Serbia, added by Implementing Regulation (EU) 2026/1228.
// https://eur-lex.europa.eu/eli/reg_impl/2026/636/oj
export const LISTED = {
  AD: "Andorra", AE: "United Arab Emirates", AC: "Ascension Island", AG: "Antigua and Barbuda", AR: "Argentina", AU: "Australia", AW: "Aruba",
  BA: "Bosnia and Herzegovina", BB: "Barbados", BH: "Bahrain", BM: "Bermuda", BQ: "Bonaire, Sint Eustatius and Saba", CA: "Canada", CH: "Switzerland",
  CL: "Chile", CW: "Curaçao", FJ: "Fiji", FK: "Falkland Islands", FO: "Faroe Islands", GB: "United Kingdom (not Northern Ireland)", GG: "Guernsey", GI: "Gibraltar",
  GL: "Greenland", HK: "Hong Kong", IM: "Isle of Man", IS: "Iceland", JE: "Jersey", JM: "Jamaica", JP: "Japan", KN: "Saint Kitts and Nevis",
  KY: "Cayman Islands", LC: "Saint Lucia", LI: "Liechtenstein", MC: "Monaco", ME: "Montenegro", MK: "North Macedonia", MS: "Montserrat", MU: "Mauritius",
  MX: "Mexico", MY: "Malaysia", NC: "New Caledonia", NZ: "New Zealand", PF: "French Polynesia", PM: "Saint Pierre and Miquelon", RS: "Serbia", SG: "Singapore",
  SH: "Saint Helena", SM: "San Marino", SX: "Sint Maarten", TT: "Trinidad and Tobago", TW: "Taiwan", US: "United States", VA: "Vatican City",
  VC: "Saint Vincent and the Grenadines", VG: "British Virgin Islands", VU: "Vanuatu", WF: "Wallis and Futuna",
};

/** Some countries on neither annex. "XX" stands for any other one. */
export const NOT_LISTED = {
  BR: "Brazil", CN: "China", CO: "Colombia", EG: "Egypt", IN: "India", ID: "Indonesia", KE: "Kenya", KR: "South Korea", MA: "Morocco",
  PH: "Philippines", QA: "Qatar", SA: "Saudi Arabia", ZA: "South Africa", TH: "Thailand", TR: "Türkiye", UA: "Ukraine", VN: "Vietnam", XX: "Another country",
};
