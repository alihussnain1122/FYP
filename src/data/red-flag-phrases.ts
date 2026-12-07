export const redFlagPhraseReviewStatus = "pending_clinical_review" as const;

export const redFlagPhraseCategories = [
  {
    category: "chest_pain",
    phrases: [
      "chest pain",
      "pain in my chest",
      "seene mein dard",
      "seene me dard",
      "سینے میں درد",
      "سینے میں تکلیف",
    ],
  },
  {
    category: "breathing_difficulty",
    phrases: [
      "difficulty breathing",
      "trouble breathing",
      "shortness of breath",
      "saans lene mein mushkil",
      "saans nahin aa rahi",
      "سانس لینے میں دشواری",
      "سانس نہیں آ رہی",
    ],
  },
  {
    category: "loss_of_consciousness",
    phrases: [
      "loss of consciousness",
      "unconscious",
      "passed out",
      "behosh",
      "hosh kho diya",
      "بے ہوش",
      "ہوش کھو دیا",
    ],
  },
  {
    category: "severe_bleeding",
    phrases: [
      "severe bleeding",
      "bleeding heavily",
      "bleeding will not stop",
      "bohat zyada khoon behna",
      "khoon band nahin ho raha",
      "شدید خون بہنا",
      "خون بند نہیں ہو رہا",
    ],
  },
  {
    category: "seizure",
    phrases: [
      "having a seizure",
      "seizure",
      "convulsion",
      "mirgi ka dora",
      "dora par raha hai",
      "دورہ پڑ رہا ہے",
      "دورہ",
    ],
  },
  {
    category: "suspected_overdose_or_poisoning",
    phrases: [
      "overdose",
      "took too much medicine",
      "poisoning",
      "zehar kha liya",
      "dawa zyada kha li",
      "زہر کھا لیا",
      "زیادہ دوا کھا لی",
    ],
  },
  {
    category: "severe_allergic_reaction",
    phrases: [
      "severe allergic reaction",
      "face swelling",
      "throat swelling",
      "chehra sooj raha hai",
      "gala sooj raha hai",
      "چہرے پر سوجن",
      "گلے میں سوجن",
    ],
  },
] as const;

export const redFlagPhrases = redFlagPhraseCategories.flatMap(({ phrases }) => [
  ...phrases,
]);
