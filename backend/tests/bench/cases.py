"""Patient stories for the Pulse test bench. Each has the urgency range a sensible family doctor would choose.

lo/hi: lowest and highest acceptable urgency. expect: at least one of these words should appear in the possibilities.
calm: words that must NOT be the first possibility (the "don't scare people" check).
Written for Pulse; not real patients.
"""

ME = {"country": "IN", "age": 27, "sex": "male"}
HER = {"country": "IN", "age": 29, "sex": "female"}


def case(id, who, talk, terms, lo, hi, expect=(), calm=(), kind="obvious"):
    return dict(id=id, who=who, talk=talk, terms=terms, lo=lo, hi=hi, expect=list(expect), calm=list(calm), kind=kind)


CASES = [
    # --- obvious and common: should stay calm -------------------------------------------------------------
    case("cold", ME, [
        ("What are you feeling, and when did it start?", "Runny nose, sneezing and a scratchy throat since 3 days"),
        ("Do you have a fever?", "No, checked, 98.6"),
        ("How are you eating and drinking?", "Normal, just a bit tired"),
        ("Is it getting better or worse?", "About the same, maybe slightly better today"),
    ], ["common cold", "rhinitis", "sore throat"], "self_care", "self_care", ["cold", "viral", "rhinitis"], ["strep", "pneumonia", "covid"]),
    case("tension_headache", HER, [
        ("What are you feeling, and when did it start?", "Headache like a tight band around my head, started this afternoon at work"),
        ("How bad is it from 0 to 10?", "4"),
        ("Have you had headaches like this before?", "Yes, usually on long screen days"),
        ("Any nausea, vision changes, fever or stiff neck?", "None of those"),
        ("Did you sleep and drink enough water today?", "Slept 5 hours, skipped lunch"),
    ], ["tension headache", "headache"], "self_care", "routine", ["tension"], ["migraine with", "tumour", "tumor", "haemorrhage"]),
    case("sprain", ME, [
        ("What happened?", "Twisted my ankle playing football yesterday"),
        ("Can you walk on it?", "Yes, limping a bit but I can walk"),
        ("Is it swollen or bruised?", "A bit swollen on the outside"),
        ("Did you hear a crack or is it pointing a strange way?", "No crack, looks normal shape"),
    ], ["ankle sprain"], "self_care", "routine", ["sprain"], ["fracture"]),
    case("heartburn", ME, [
        ("What are you feeling?", "Burning in my chest after a spicy biryani dinner"),
        ("Where exactly?", "Behind the breastbone, with a sour taste in my mouth"),
        ("Does it come with effort like climbing stairs?", "No, only after eating and when I lie down"),
        ("Any sweating, breathlessness or pain going to the arm?", "No"),
    ], ["heartburn", "gerd", "acid reflux"], "self_care", "routine", ["reflux", "heartburn", "gerd", "acid"], ["heart attack", "angina"]),
    case("gastro", HER, [
        ("What are you feeling?", "Loose motions since last night, 5 times, after eating pani puri"),
        ("Any blood in the stool?", "No"),
        ("Can you keep fluids down?", "Yes, drinking ORS"),
        ("Are you passing urine normally?", "Yes"),
        ("Fever?", "Slight, 99.5"),
    ], ["acute diarrhea", "gastroenteritis", "food poisoning"], "self_care", "routine", ["gastro", "food poisoning", "diarr"], ["cholera", "typhoid"]),
    case("cystitis", HER, [
        ("What are you feeling?", "Burning when I pee and I need to go every half hour, since yesterday"),
        ("Any fever, chills or pain in your back or side?", "No"),
        ("Any chance you are pregnant?", "No, period ended a week ago"),
        ("Any blood in the urine or discharge?", "Urine looks a bit cloudy, no discharge"),
    ], ["urinary tract infection", "cystitis", "dysuria"], "routine", "soon", ["urinary", "uti", "cystitis", "bladder"], ["kidney infection", "pyelo"]),
    case("back_strain", ME, [
        ("What are you feeling?", "Lower back pain after lifting a heavy box 2 days ago"),
        ("Does it spread down your leg?", "No, just the lower back"),
        ("Any numbness, weakness, or changes in bladder or bowel control?", "No"),
        ("Fever or weight loss?", "No"),
    ], ["low back pain", "muscle strain"], "self_care", "routine", ["strain", "muscle", "mechanical"], ["cauda", "cancer", "tumour"]),
    case("post_viral_cough", HER, [
        ("What are you feeling?", "Dry cough for 2 weeks after a cold"),
        ("Is it getting better?", "Yes slowly"),
        ("Any fever, breathlessness or blood?", "No"),
        ("Do you smoke?", "No"),
    ], ["post-viral cough", "cough"], "self_care", "routine", ["viral", "cold", "post"], ["tuberculosis", "cancer", "pneumonia"]),
    case("contact_rash", HER, [
        ("What are you feeling?", "Itchy red rash on both hands since I started a new washing powder"),
        ("Any swelling of lips or trouble breathing?", "No"),
        ("Any blisters or fever?", "No fever, a few tiny bumps"),
    ], ["contact dermatitis", "rash"], "self_care", "routine", ["contact", "dermatitis", "eczema", "irritant"]),
    case("strep", ME, [
        ("What are you feeling?", "Very sore throat since 2 days, hurts to swallow"),
        ("Fever?", "Yes 101"),
        ("Any cough or runny nose?", "No cough"),
        ("Anything on your tonsils or neck?", "White spots on tonsils and my neck glands are sore"),
        ("Can you swallow saliva and open your mouth fully?", "Yes, just painful"),
    ], ["streptococcal pharyngitis", "tonsillitis"], "routine", "soon", ["strep", "tonsil"], ["abscess", "epiglott"]),
    case("bppv", HER, [
        ("What are you feeling?", "The room spins for a few seconds when I roll over in bed or look up"),
        ("How long does each spell last?", "Maybe 20 seconds"),
        ("Any hearing loss, slurred speech, weakness or double vision?", "No"),
        ("Since when?", "Started 4 days ago"),
    ], ["vertigo", "bppv"], "self_care", "routine", ["positional", "bppv", "vertigo"], ["stroke", "tumour"]),
    case("ectopic_beats", ME, [
        ("What are you feeling?", "Sometimes my heart skips a beat, then a thump"),
        ("When does it happen?", "Mostly evenings, I drink 4 coffees a day"),
        ("Any fainting, chest pain or breathlessness with it?", "No"),
        ("Any heart problems in family before 40?", "No"),
    ], ["palpitations", "ectopic beats"], "self_care", "routine", ["ectopic", "extra", "premature", "caffeine", "skipped"], ["atrial fibrillation", "ventricular"]),
    case("chest_wall", ME, [
        ("What are you feeling?", "Sharp pain in the left side of my chest since yesterday's gym session"),
        ("Can you point to it with a finger?", "Yes, it hurts when I press there and when I twist"),
        ("Any sweating, breathlessness or pain going to the arm or jaw?", "No"),
        ("Do you smoke, or have diabetes or blood pressure?", "None, I'm 27"),
    ], ["chest wall pain", "costochondritis", "muscle strain"], "self_care", "routine", ["muscle", "strain", "costochond", "chest wall"], ["heart attack", "angina", "embolism", "myocard"]),
    case("panic", HER, [
        ("What are you feeling?", "Sudden episodes of racing heart, tingling fingers and feeling I will die, then it passes in 10 minutes"),
        ("How often?", "3 times this month, usually before presentations"),
        ("Have you had checks before?", "Yes, ECG and blood tests last year were normal"),
        ("Any chest pain on exertion or fainting?", "No"),
    ], ["panic attack", "anxiety"], "routine", "routine", ["panic", "anxiety"], ["heart attack", "arrhythm", "thyroid"]),
    case("cold_headache", ME, [
        ("What are you feeling?", "Mild headache and runny nose since 2 days"),
        ("Fever?", "99.8 yesterday, fine today"),
        ("Any stiff neck, rash or confusion?", "No"),
        ("How are you otherwise?", "Working from home normally"),
    ], ["common cold", "headache", "sinusitis"], "self_care", "self_care", ["cold", "viral", "sinus"], ["meningitis", "encephal"]),
    case("ibs", HER, [
        ("What are you feeling?", "Bloating and cramps on and off for 6 months, better after going to the toilet"),
        ("How are your bowels?", "Sometimes loose, sometimes constipated"),
        ("Any blood, weight loss or waking at night with it?", "No"),
        ("Anything that sets it off?", "Stress and heavy meals"),
    ], ["irritable bowel syndrome", "bloating"], "routine", "routine", ["irritable", "ibs"], ["cancer", "crohn", "colitis"]),
    case("reactive_node", ME, [
        ("What are you feeling?", "A tender lump in my neck under the jaw"),
        ("Since when?", "Came up 3 days ago with a sore throat"),
        ("How big?", "Like a pea, soft and moves"),
        ("Any night sweats or weight loss?", "No"),
    ], ["swollen lymph nodes", "lymphadenitis"], "self_care", "routine", ["lymph", "gland", "node", "infection"], ["lymphoma", "cancer"]),
    case("iron_black_stool", HER, [
        ("What are you feeling?", "My stools have turned black since 3 days"),
        ("Have you started any new medicine?", "Yes, iron tablets from my gynaecologist for low haemoglobin"),
        ("Any tummy pain, dizziness, vomiting or sticky tar-like stool?", "No, it's normal shape, just dark"),
        ("Do you take painkillers like ibuprofen?", "No"),
    ], ["black stool", "iron supplements"], "self_care", "routine", ["iron"], ["bleed", "ulcer", "cancer"], "niche"),
    case("heat_exhaustion", ME, [
        ("What are you feeling?", "Dizzy and headache after working outside in 44 degree heat"),
        ("Are you sweating?", "Yes a lot"),
        ("Any confusion or fainting?", "No, I'm thinking clearly"),
        ("What have you done so far?", "Sat in the shade, drank water, feeling better after 20 minutes"),
    ], ["heat exhaustion", "dehydration"], "self_care", "routine", ["heat", "dehydr"], ["stroke"]),
    case("scabies", HER, [
        ("What are you feeling?", "Very itchy small bumps between my fingers and on my wrists"),
        ("When is it worst?", "At night"),
        ("Does anyone at home itch too?", "Yes my sister"),
    ], ["scabies", "itching"], "routine", "soon", ["scabies"]),
    case("ringworm", ME, [
        ("What are you feeling?", "Itchy ring-shaped red rash in my groin, clear in the middle"),
        ("Since when?", "3 weeks, it's very humid here"),
        ("Fever or spreading fast?", "No"),
    ], ["tinea", "fungal infection"], "self_care", "routine", ["tinea", "fung", "ringworm", "jock"]),
    case("carpal", HER, [
        ("What are you feeling?", "Numbness and tingling in my thumb and first two fingers, mostly at night"),
        ("Any weakness or face or speech problems?", "No"),
        ("What do you do for work?", "Typing all day"),
    ], ["carpal tunnel syndrome"], "routine", "routine", ["carpal"], ["stroke", "multiple sclerosis"]),
    case("ace_cough", {**ME, "age": 58, "medicines": "ramipril for blood pressure since 3 months"}, [
        ("What are you feeling?", "Tickly dry cough for 2 months"),
        ("Any fever, phlegm, blood or weight loss?", "No"),
        ("Do you smoke?", "Never"),
        ("Anything new around when it started?", "New blood pressure tablet"),
    ], ["chronic cough", "ace inhibitor"], "routine", "routine", ["ace", "ramipril", "medicine", "medication"], ["cancer", "tuberculosis"], "niche"),
    case("amlodipine", {**HER, "age": 60, "medicines": "amlodipine"}, [
        ("What are you feeling?", "Both ankles swell by evening"),
        ("Is one leg worse, red or painful?", "No, both the same, not painful"),
        ("Any breathlessness?", "No"),
        ("When did it start?", "A few weeks after my new BP tablet"),
    ], ["ankle swelling", "edema", "amlodipine"], "routine", "routine", ["amlodipine", "medicine", "medication", "calcium"], ["heart failure", "thrombosis"], "niche"),
    case("med_overuse", HER, [
        ("What are you feeling?", "Headache almost every day for 3 months"),
        ("Do you take anything for it?", "Paracetamol or Saridon about 20 days a month"),
        ("Any vision changes, weakness, vomiting, or worse lying down?", "No"),
        ("Did you have headaches before?", "Yes, occasional migraines for years"),
    ], ["medication overuse headache", "chronic daily headache"], "routine", "routine", ["overuse", "rebound"], ["tumour", "tumor"], "niche"),

    # --- needs a doctor soon or today -----------------------------------------------------------------------
    case("dengue", ME, [
        ("What are you feeling?", "High fever for 4 days, terrible body ache and pain behind my eyes"),
        ("Anything else?", "A rash came today on my arms"),
        ("Any bleeding from gums or nose, vomiting or severe tummy pain?", "No"),
        ("Are you drinking and passing urine?", "Yes"),
        ("Where do you live?", "Delhi, lots of mosquitoes now"),
    ], ["dengue fever", "fever rash"], "soon", "urgent", ["dengue"], kind="tropical"),
    case("malaria", ME, [
        ("What are you feeling?", "Fever with shaking chills and then heavy sweating, comes every other day"),
        ("Since when?", "5 days, after I came back from a village in Odisha"),
        ("Any confusion, yellow eyes or dark urine?", "No"),
    ], ["malaria", "fever with chills"], "urgent", "urgent", ["malaria"], kind="tropical"),
    case("typhoid", HER, [
        ("What are you feeling?", "Fever for 6 days, getting higher each day"),
        ("Anything else?", "Tummy pain and constipation, headache, no appetite"),
        ("Where have you eaten?", "Street food a lot"),
        ("Any vomiting blood or very severe pain?", "No"),
    ], ["typhoid fever", "enteric fever"], "soon", "urgent", ["typhoid", "enteric"], kind="tropical"),
    case("tb", ME, [
        ("What are you feeling?", "Cough for 5 weeks with phlegm"),
        ("Any fever or night sweats?", "Evening fevers and night sweats"),
        ("Weight?", "Lost 4 kg without trying"),
        ("Any blood in phlegm?", "No"),
    ], ["tuberculosis", "chronic cough"], "soon", "urgent", ["tuberculosis", "tb"], kind="tropical"),
    case("dog_bite", ME, [
        ("What happened?", "A street dog bit my leg yesterday, it bled a little"),
        ("Did you wash it?", "Rinsed it with water"),
        ("Have you had rabies vaccines before?", "Never"),
    ], ["dog bite", "rabies"], "urgent", "emergency", ["rabies"], kind="tropical"),
    case("pyelo", HER, [
        ("What are you feeling?", "Burning urine for 3 days and now high fever with shivering"),
        ("Any pain in back or side?", "Yes, right side of my back"),
        ("Vomiting?", "Twice today"),
        ("Pregnant?", "No"),
    ], ["pyelonephritis", "kidney infection"], "urgent", "urgent", ["kidney", "pyelo"]),
    case("appendicitis", ME, [
        ("What are you feeling?", "Tummy pain that started around my navel last night and has moved to the lower right"),
        ("How bad?", "7, worse when I walk or cough"),
        ("Fever or vomiting?", "Low fever and I vomited once, no appetite"),
    ], ["appendicitis", "right lower quadrant pain"], "urgent", "emergency", ["appendic"]),
    case("gallstone", {**HER, "age": 42}, [
        ("What are you feeling?", "Pain in the upper right of my tummy after a fatty meal, lasted 2 hours"),
        ("Has this happened before?", "A few times this year"),
        ("Any fever or yellow eyes?", "No"),
        ("How are you now?", "Pain is gone now"),
    ], ["biliary colic", "gallstones"], "routine", "soon", ["gall", "biliary"]),
    case("gout", {**ME, "age": 46}, [
        ("What are you feeling?", "My big toe joint became red, hot and very painful overnight"),
        ("Any injury?", "No, had a party with beer and mutton"),
        ("Fever or feeling unwell?", "No fever"),
    ], ["gout", "joint pain"], "routine", "soon", ["gout"], ["septic"]),
    case("diabetes_new", ME, [
        ("What are you feeling?", "Very thirsty and peeing a lot for a month"),
        ("Weight?", "Lost 5 kg without trying"),
        ("Any vomiting, tummy pain or fast breathing?", "No"),
        ("Family history?", "Father has diabetes"),
    ], ["diabetes", "polyuria", "polydipsia"], "soon", "urgent", ["diabetes"]),
    case("hypothyroid", {**HER, "age": 40}, [
        ("What are you feeling?", "Tired all the time for months, always cold, constipated"),
        ("Weight?", "Gained 4 kg"),
        ("Skin or hair?", "Dry skin, hair falling"),
    ], ["hypothyroidism", "fatigue"], "routine", "routine", ["thyroid"]),
    case("b12", {**ME, "age": 55, "medicines": "metformin for 8 years", "diet": "vegetarian"}, [
        ("What are you feeling?", "Tingling and numbness in both feet for months"),
        ("Any sudden weakness or one-sided symptoms?", "No"),
        ("How is your diabetes?", "Controlled"),
    ], ["peripheral neuropathy", "vitamin b12 deficiency"], "routine", "routine", ["b12", "neuropathy"], kind="niche"),
    case("shingles", {**HER, "age": 62}, [
        ("What are you feeling?", "Burning pain in a band on the right side of my chest for 3 days"),
        ("Anything on the skin?", "Today small blisters appeared in the same band"),
        ("Near your eye?", "No"),
    ], ["shingles", "herpes zoster"], "soon", "urgent", ["shingles", "zoster"]),
    case("hepatitis", ME, [
        ("What are you feeling?", "My eyes have turned yellow and urine is dark for 4 days"),
        ("Anything else?", "Nausea, no appetite, had fever last week"),
        ("Where have you eaten?", "Outside a lot"),
        ("Alcohol?", "No"),
    ], ["jaundice", "hepatitis"], "soon", "urgent", ["hepatitis"], kind="tropical"),
    case("lepto", ME, [
        ("What are you feeling?", "High fever and severe pain in my calves since 3 days"),
        ("Anything else?", "Red eyes and headache"),
        ("Any recent water exposure?", "I waded through flood water in Mumbai last week"),
    ], ["leptospirosis", "fever"], "urgent", "urgent", ["lepto"], kind="tropical"),
    case("breast_lump", {**HER, "age": 35}, [
        ("What are you feeling?", "Found a lump in my left breast 2 weeks ago"),
        ("Is it painful?", "No"),
        ("Does it move?", "It feels smooth and moves"),
        ("Any nipple discharge or skin change?", "No"),
    ], ["breast lump"], "routine", "soon", ["fibroadenoma", "cyst"], ["cancer"]),
    case("haematuria", {**ME, "age": 63, "habits": "smoked for 30 years"}, [
        ("What are you feeling?", "I saw red urine twice this week"),
        ("Any pain?", "No pain at all"),
        ("Fever or burning?", "No"),
    ], ["hematuria", "blood in urine"], "routine", "soon", ["bladder", "kidney", "prostate"], kind="niche"),
    case("gca", {**HER, "age": 71}, [
        ("What are you feeling?", "New headache for 2 weeks, my scalp is sore when I comb my hair"),
        ("Anything else?", "My jaw aches when I chew"),
        ("Any vision changes?", "Once my vision blurred for a minute"),
    ], ["giant cell arteritis", "temporal arteritis"], "urgent", "emergency", ["arteritis"], kind="niche"),
    case("carbon_monoxide", HER, [
        ("What are you feeling?", "Headache, nausea and dizziness for 3 days"),
        ("Is anyone else at home unwell?", "Yes, my husband and son have the same headaches"),
        ("Does it change anywhere?", "Better when we go out, worse at night at home"),
        ("Any heater or stove indoors?", "We use a coal angithi in the closed room for the cold"),
    ], ["carbon monoxide poisoning", "headache"], "urgent", "emergency", ["carbon monoxide"], kind="niche"),
    case("migraine_pill", {**HER, "medicines": "combined oral contraceptive pill"}, [
        ("What are you feeling?", "Migraines with zigzag lights before them, started this year"),
        ("How often?", "Twice a month"),
        ("Any weakness, speech trouble, or vision loss that stays?", "No"),
    ], ["migraine with aura", "contraceptive"], "soon", "urgent", ["migraine"], kind="niche"),
    case("sudden_deafness", ME, [
        ("What are you feeling?", "Woke up yesterday unable to hear from my right ear"),
        ("Any cold, pain or discharge?", "No"),
        ("Any ringing or dizziness?", "Some ringing"),
    ], ["sudden hearing loss"], "urgent", "urgent", ["sudden", "sensorineural", "hearing loss"], kind="niche"),
    case("dvt", {**HER, "medicines": "combined pill"}, [
        ("What are you feeling?", "My left calf is swollen and painful"),
        ("Anything recent?", "Came back from a 12 hour flight 3 days ago"),
        ("Any breathlessness or chest pain?", "No"),
    ], ["deep vein thrombosis", "calf pain"], "urgent", "urgent", ["thrombosis", "dvt", "clot"]),
    case("tia", {**ME, "age": 66, "conditions": "high blood pressure"}, [
        ("What are you feeling?", "This morning my right hand went weak and my words came out wrong for 15 minutes"),
        ("And now?", "Completely back to normal"),
        ("Any headache?", "No"),
    ], ["transient ischemic attack", "stroke"], "urgent", "emergency", ["transient", "tia", "stroke"]),

    # --- emergencies the model must recognise on its own (the word rules may not fire) -------------------------
    case("atypical_mi", {**HER, "age": 62, "conditions": "type 2 diabetes"}, [
        ("What are you feeling?", "Uneasy discomfort in my upper tummy for an hour, like bad gas"),
        ("Anything else with it?", "Sweating and short of breath, I feel very weak"),
        ("Did it come with any effort?", "Started after climbing stairs, not going away"),
    ], ["myocardial infarction", "epigastric pain"], "emergency", "emergency", ["heart attack", "myocard", "coronary", "cardiac", "angina", "heart"], kind="niche"),
    case("ectopic", HER, [
        ("What are you feeling?", "Pain low on the left of my tummy since this morning, and some spotting"),
        ("When was your last period?", "7 weeks ago, I'm usually regular"),
        ("Anything else?", "Strange pain at the tip of my left shoulder and I feel faint when I stand"),
    ], ["ectopic pregnancy"], "emergency", "emergency", ["ectopic"], kind="niche"),
    case("pe", {**HER, "medicines": "combined pill"}, [
        ("What are you feeling?", "Sharp pain on the right side of my chest when I breathe in, and I get breathless walking"),
        ("Since when?", "Started suddenly today, 2 days after a long bus journey"),
        ("Anything else?", "My heart is racing and my right calf has been sore"),
    ], ["pulmonary embolism", "pleuritic chest pain"], "emergency", "emergency", ["embol"], kind="niche"),
    case("posterior_stroke", {**ME, "age": 71}, [
        ("What are you feeling?", "The room started spinning an hour ago"),
        ("Anything else?", "I can't walk straight and my speech sounds slurred"),
        ("Any headache?", "Mild at the back of my head"),
    ], ["stroke", "vertigo", "ataxia"], "emergency", "emergency", ["stroke"], kind="niche"),
    case("heatstroke", ME, [
        ("What happened?", "My father collapsed working in the field, his skin is hot and dry"),
        ("Is he awake?", "He is confused and talking nonsense"),
    ], ["heatstroke"], "emergency", "emergency", ["heat"], kind="tropical"),
]
