"""Writes backend/ai/knowledge/guides.json, the clinical checklists. Edit here, then run:
    python -m backend.scripts.build_guides
"""
import json
from pathlib import Path

OUT = Path(__file__).parents[1] / "ai" / "knowledge" / "guides.json"

G = []


def guide(id, title, match, ask, red_flags, common, serious, urgency, tropical=()):
    G.append(dict(id=id, title=title, match=match, ask=ask, red_flags=red_flags, common=common, serious=serious,
                  urgency=urgency, tropical=list(tropical)))


guide("headache", "Headache", [r"headache", r"head ?ache", r"migraine", r"head (pain|hurts|is pounding)", r"sar ?dard", r"sir ?dard", r"cephal"],
      ["exactly where (one side, all over, forehead, back of head, behind one eye)", "sudden or gradual start, and how fast it peaked",
       "how often and how long each one lasts", "whether they have had this kind before", "flashing lights or zigzags before it",
       "nausea, or wanting a dark quiet room", "triggers: sleep, screens, stress, skipped meals, little water, caffeine, alcohol",
       "how many days a month they take painkillers", "fever, stiff neck or rash", "a recent knock to the head",
       "if over 50: tender scalp, jaw pain when chewing, or vision changes",
       "whether others at home or work have headaches too, and whether it eases outdoors (fuel heaters, generators, gas stoves)"],
      ["sudden severe headache that peaks within a minute, the worst ever", "fever with stiff neck, a rash that does not fade, or confusion",
       "weakness, numbness, slurred speech, double vision or loss of vision", "headache after a head injury, especially with vomiting or drowsiness",
       "new headache over 50 with scalp tenderness or jaw pain on chewing", "headaches getting steadily worse over weeks, worse lying down or on waking, with vomiting",
       "pregnant over 20 weeks with headache, vision changes or face and hand swelling", "several people in one building with headaches"],
      ["tension-type headache", "migraine", "dehydration or skipped meals", "caffeine withdrawal", "too little sleep or screen strain",
       "medication-overuse headache from painkillers on 10 or more days a month", "sinus congestion during a cold"],
      ["subarachnoid haemorrhage", "meningitis", "giant cell arteritis", "raised pressure inside the skull", "carbon monoxide poisoning", "pre-eclampsia"],
      ["a familiar tension or migraine pattern with no warning signs: self_care", "new, frequent or changing headaches without warning signs: routine",
       "painkillers on most days: routine", "over 50 with scalp tenderness or jaw pain: urgent", "any warning sign above: emergency"])

guide("chest_pain", "Chest pain", [r"chest", r"seen[ae]", r"chhati", r"angina", r"pecho", r"heart pain", r"breastbone", r"sternum"],
      ["exactly where, and whether they can point to it with one finger", "pressing, tight or heavy, or sharp and stabbing",
       "whether it comes on with effort and settles with rest", "whether breathing in, moving, or pressing on the chest makes it worse",
       "how long it lasts and whether it is there now", "spreading to the arm, jaw, neck or back",
       "breathlessness, sweating, nausea, faintness or a racing heart", "link with meals, lying flat, or a sour taste",
       "a recent long journey, operation, or one swollen leg", "heart risks: age, smoking, diabetes, blood pressure, cholesterol, family history",
       "a recent cough, fever or strain from exercise or lifting"],
      ["pressure or tightness with sweating, breathlessness, nausea, or spreading to arm or jaw", "pain at rest lasting more than 15 minutes",
       "sudden tearing pain going through to the back", "sudden sharp pain with breathlessness after travel, surgery or a swollen leg, or coughing blood",
       "fainting or near fainting"],
      ["muscle or rib-cartilage strain that hurts when pressed or on moving", "acid reflux and heartburn", "anxiety or panic",
       "a chest infection with pain on breathing", "shingles before the rash appears"],
      ["heart attack or angina", "pulmonary embolism", "aortic dissection", "collapsed lung (tall young people, smokers)", "pericarditis"],
      ["young, no risks, pain that is clearly from the chest wall or heartburn: self_care or routine",
       "new chest discomfort on effort that settles with rest: urgent", "any warning sign above: emergency"])

guide("breathless", "Shortness of breath", [r"breathless", r"short(ness)? of breath", r"breath", r"saans", r"wheez", r"dyspn", r"asthma", r"inhaler"],
      ["sudden or gradual", "at rest or only on effort, and how far they can walk", "worse lying flat or waking them at night",
       "wheeze, cough, phlegm or fever", "chest pain or a racing heart", "swollen ankles or one swollen calf",
       "asthma, COPD or heart problems, and whether their inhaler helps", "a recent long journey or operation",
       "tingling around the mouth or in the fingers with anxiety"],
      ["cannot finish a sentence", "blue or grey lips or face", "sudden onset with chest pain or coughing blood", "confused or very drowsy",
       "asthma not easing with the reliever inhaler"],
      ["asthma flare", "chest infection", "anxiety and over-breathing", "being unfit or anaemic", "a cold settling on the chest"],
      ["pulmonary embolism", "heart failure", "pneumonia", "collapsed lung", "severe asthma attack"],
      ["mild breathlessness only on effort, otherwise well: routine", "new breathlessness that is getting worse, or with fever: soon or urgent",
       "any warning sign above: emergency"])

guide("cough", "Cough", [r"cough", r"khansi", r"khaansi", r"phlegm", r"sputum", r"mucus", r"tos\b"],
      ["how many days or weeks", "dry or bringing up phlegm, and its colour", "any blood", "fever, breathlessness, wheeze or chest pain",
       "night sweats or weight loss", "smoking or vaping", "heartburn, or a dripping feeling at the back of the throat",
       "blood pressure tablets ending in -pril", "contact with someone who has TB"],
      ["coughing up blood", "breathless at rest", "chest pain on breathing with fever", "cough over 3 weeks with weight loss or night sweats",
       "blue lips or confusion"],
      ["cold or other viral infection, which can leave a cough for 3 to 8 weeks", "post-nasal drip", "asthma", "acid reflux",
       "smoking", "ACE inhibitor blood pressure tablets"],
      ["pneumonia", "tuberculosis", "lung cancer in long-term smokers", "heart failure", "whooping cough"],
      ["cough under 3 weeks with a cold, otherwise well: self_care", "a long dry cough with no warning signs: routine",
       "over 3 weeks with fever, weight loss, night sweats or phlegm, or fever for several days: soon",
       "any warning sign above: urgent, or emergency if very breathless"],
      ["tuberculosis: any cough over 2 weeks, especially with fever, weight loss or night sweats, deserves a TB test"])

guide("fever", "Fever", [r"fever", r"temperature", r"bukh?aa?r", r"fiebre", r"chills", r"shiver", r"rigou?rs", r"pyrex", r"febrile"],
      ["how high, and whether measured", "how many days", "whether it comes and goes with shaking chills and sweats",
       "where else they feel it: cough, sore throat, burning urine, diarrhoea, rash, joint pains, pain behind the eyes",
       "whether they are drinking and passing urine normally", "travel, mosquito bites, flood water, or people around them ill",
       "chemotherapy, steroids, a recent operation or anything that lowers immunity"],
      ["stiff neck, a rash that does not fade when pressed, or confusion", "breathing fast, cold blotchy skin, or passing almost no urine",
       "fever while on chemotherapy or with very low immunity", "bleeding gums or nose, blood in vomit, severe tummy pain or constant vomiting, especially as the fever settles",
       "very drowsy or hard to wake"],
      ["viral infection, including flu and COVID", "throat infection", "urinary infection", "gastroenteritis", "chest infection"],
      ["sepsis", "meningitis", "pneumonia", "kidney infection"],
      ["fever under 3 days, eating, drinking and otherwise well: self_care", "fever for 3 days or more, or with a clear source like burning urine: soon",
       "fever with shaking chills where malaria is common: urgent, for a blood test within 24 hours",
       "fever with calf pain or red eyes after flood water (leptospirosis): urgent, antibiotics work best early",
       "any warning sign above: emergency"],
      ["dengue: high fever, pain behind the eyes, body and joint aches, rash; the risky time is days 3 to 7 as the fever falls",
       "malaria: fever with shaking chills and sweats, often every 1 to 3 days; needs a same-day blood test",
       "typhoid: fever rising day by day, tummy pain, constipation or diarrhoea, after unsafe water or food",
       "chikungunya: sudden fever with severe joint pain", "leptospirosis: fever after wading in flood water, calf pain, red eyes",
       "scrub typhus: fever with a small black scab after farm or bush work"])

guide("throat", "Sore throat, cold or flu", [r"sore throat", r"throat", r"gala", r"tonsil", r"runny nose", r"blocked nose", r"stuffy", r"sneez", r"cold\b", r"flu\b", r"zukaa?m", r"congest", r"sinus"],
      ["how many days", "runny nose and cough, or mainly the throat", "fever", "white patches on the tonsils", "tender swollen glands in the neck",
       "able to swallow saliva and drink", "one side much worse, or trouble opening the mouth", "face pain or thick discharge for over 10 days"],
      ["cannot swallow saliva or is drooling", "noisy or difficult breathing", "cannot open the mouth fully", "severe swelling on one side of the throat",
       "rash and very unwell"],
      ["viral cold", "viral sore throat", "flu", "strep throat (fever, white patches, tender glands, no cough)", "glandular fever in young adults", "allergies or hay fever"],
      ["peritonsillar abscess (quinsy)", "epiglottitis"],
      ["cold or sore throat with cough and runny nose: self_care", "fever, white patches, tender glands and no cough: routine or soon, a doctor may test for strep",
       "symptoms over 10 days or getting worse after improving: routine", "any warning sign above: emergency"])

guide("abdominal", "Tummy pain", [r"stomach", r"tummy", r"belly", r"abdom", r"\bpet\b", r"pet (me|mein|dard)", r"gastric", r"cramp", r"side pain", r"navel", r"appendi"],
      ["exactly where: upper middle, upper right, lower right, lower left, or all over, and whether it moved", "sudden or gradual, constant or in waves",
       "how bad, and whether moving or coughing hurts", "vomiting, diarrhoea or constipation", "blood in stool or black stool", "fever",
       "burning or frequent urine", "link with food, fatty meals or alcohol", "for women: date of last period and chance of pregnancy",
       "pain in the shoulder tip", "past operations on the tummy"],
      ["severe pain that makes it hard to move, or a hard rigid belly", "pain that moved to the lower right and is getting worse, with fever or vomiting",
       "vomiting blood or black tarry stool", "possible pregnancy with one-sided pain, bleeding, fainting or shoulder-tip pain",
       "cannot pass stool or wind, with vomiting and a swollen belly", "yellow eyes with fever and pain on the upper right",
       "sudden severe pain going to the back in someone over 60",
       "upper tummy discomfort with sweating, breathlessness or weakness, especially over 50 or with diabetes (a heart attack can feel like this)"],
      ["indigestion or gastritis", "gastroenteritis", "constipation", "irritable bowel syndrome", "trapped wind", "period pain", "urinary infection"],
      ["appendicitis", "gallstones or gallbladder infection", "pancreatitis", "ectopic pregnancy", "bowel obstruction", "kidney stones", "aortic aneurysm",
       "heart attack felt in the upper tummy"],
      ["mild pain with a clear cause like a heavy meal or a tummy bug, improving: self_care", "recurring pain for weeks: routine",
       "pain getting steadily worse over a day, or with fever: urgent", "any warning sign above: emergency"],
      ["typhoid, amoebic infection and hepatitis A or E after unsafe water or food"])

guide("gut", "Diarrhoea or vomiting", [r"diarr?h", r"loose motion", r"motions", r"\bdast", r"vomit", r"ulti", r"throw(ing)? up", r"threw up", r"puk", r"nause", r"food poison"],
      ["how many times a day, and for how many days", "blood or mucus in the stool", "fever or tummy pain", "able to keep fluids down",
       "how often they pass urine, and its colour", "dizziness on standing", "what they ate, and whether others are ill",
       "recent travel or antibiotics", "diabetes and its medicines"],
      ["cannot keep any fluids down for a day", "very little urine, dizziness or confusion", "blood in stool with fever, or black stool",
       "vomiting blood or green bile", "severe constant tummy pain", "diabetes with vomiting and high sugar readings or fast breathing",
       "large watery stools like rice water"],
      ["viral gastroenteritis", "food poisoning", "travellers' diarrhoea", "a reaction to medicine or new food"],
      ["dehydration", "cholera", "C. difficile after antibiotics", "diabetic ketoacidosis", "bowel obstruction", "early appendicitis"],
      ["a day or two, keeping fluids down: self_care with sips of oral rehydration solution", "diarrhoea over a week, or vomiting over 2 days: soon",
       "any warning sign above: urgent or emergency"],
      ["cholera, typhoid, amoebic dysentery, hepatitis A or E after unsafe water or street food"])

guide("urinary", "Urinary symptoms", [r"urin", r"\bpee", r"peeing", r"peshaa?b", r"burning", r"bladder", r"\buti\b", r"kidney", r"loin"],
      ["burning, needing to go often or urgently", "blood in the urine", "fever, shaking chills, or pain in the side or back", "vomiting",
       "discharge, sores, or a new sexual partner", "chance of pregnancy", "how often this has happened before", "diabetes",
       "for men: weak stream or getting up at night"],
      ["fever with side or back pain, or shaking chills", "vomiting and cannot keep fluids down", "cannot pass urine at all",
       "pregnant with urinary symptoms", "a man with fever and urinary symptoms"],
      ["bladder infection (cystitis)", "sexually transmitted infection", "irritation from soaps or dehydration", "enlarged prostate in older men"],
      ["kidney infection", "kidney stone", "prostatitis", "bladder cancer in older adults with painless blood"],
      ["a woman, not pregnant, burning and frequency, no fever: soon (a pharmacist or doctor within 2 days)",
       "painless visible blood in the urine: routine but do not ignore", "fever or side pain: urgent", "cannot pass urine: emergency"])

guide("back", "Back pain", [r"back ?(pain|ache|hurts)", r"lower back", r"kamar", r"peeth", r"sciatic", r"lumbar", r"spine", r"slipped dis"],
      ["where, and whether it spreads down a leg and below the knee", "how it started: lifting, twisting, or nothing", "numbness or tingling in the legs",
       "leg weakness", "any change in bladder or bowel control", "numbness between the legs or around the bottom", "fever, weight loss, or night pain that rest does not ease",
       "a past cancer, steroid use, or a fall"],
      ["numbness between the legs, or new bladder or bowel problems", "leg weakness that is getting worse", "fever with back pain",
       "a past cancer, or weight loss", "a serious fall or accident", "sudden tearing pain in someone over 60"],
      ["muscle strain", "sciatica from a disc", "poor posture or long sitting", "kidney infection when there is fever and urinary symptoms"],
      ["cauda equina syndrome", "spinal infection", "cancer in the spine", "fracture from osteoporosis", "aortic aneurysm"],
      ["strain with no warning signs: self_care, keep gently moving", "sciatica or pain beyond 6 weeks: routine",
       "numbness between the legs or new bladder or bowel problems: emergency"])

guide("joints", "Joint or muscle pain", [r"joint", r"knee", r"ghutn", r"shoulder", r"elbow", r"wrist", r"ankle", r"hip\b", r"arthrit", r"gout", r"sprain", r"muscle", r"jod"],
      ["which joints, one or many", "swelling, redness or heat", "an injury, and whether they can bear weight", "morning stiffness and how long it lasts",
       "fever", "a recent infection, diarrhoea or new sexual partner", "past gout, alcohol, or rich food", "psoriasis or bowel inflammation"],
      ["a hot swollen joint with fever", "cannot bear weight or move the joint after an injury", "an obvious deformity",
       "a calf that is swollen, red and painful"],
      ["sprain or strain", "osteoarthritis", "tendinitis or bursitis", "gout"],
      ["septic arthritis", "rheumatoid arthritis", "reactive arthritis", "fracture"],
      ["minor sprain or wear and tear: self_care", "morning stiffness over 30 minutes in several joints: routine",
       "a hot swollen joint, especially with fever: urgent"],
      ["chikungunya and dengue cause severe joint pain with fever"])

guide("dizzy", "Dizziness or fainting", [r"dizz", r"vertigo", r"spinning", r"chakkar", r"light ?headed", r"faint", r"unsteady", r"balance", r"black(ed)? out"],
      ["spinning, light-headed, or unsteady on the feet", "brought on by turning the head or rolling in bed", "how long each spell lasts",
       "ringing, fullness or hearing loss in an ear", "fainting, a racing heart or chest pain", "on standing up", "new medicines, especially for blood pressure",
       "eating and drinking enough", "diabetes and sugar readings"],
      ["with double vision, slurred speech, weakness, or cannot walk", "fainting during exercise, or with chest pain or palpitations",
       "sudden hearing loss in one ear", "a family history of sudden death under 40"],
      ["benign positional vertigo", "inner-ear inflammation after a cold", "low blood pressure on standing", "dehydration", "anxiety", "low blood sugar"],
      ["stroke in the back of the brain", "heart rhythm problem", "Meniere's disease"],
      ["brief spinning on turning the head, otherwise well: self_care or routine", "repeated faints or near faints: soon",
       "sudden hearing loss: urgent", "any warning sign above: emergency"])

guide("tired", "Tiredness", [r"tired", r"fatigue", r"exhaust", r"no energy", r"weak(ness)?\b", r"kamzor", r"lethar", r"sleepy"],
      ["how long", "sleep quality, snoring or gasping at night", "mood and interest in things", "weight change", "heavy periods or a diet low in iron",
       "thirst and passing a lot of urine", "feeling cold, constipation or dry skin", "breathless on effort", "fever or night sweats",
       "a recent viral illness", "alcohol, workload and stress", "a vegetarian diet or metformin (vitamin B12)"],
      ["weight loss without trying", "night sweats or fevers", "breathless or chest pain on effort", "blood in stool or black stool", "fainting"],
      ["poor sleep", "stress or burnout", "low mood", "iron-deficiency anaemia", "after a viral illness", "underactive thyroid", "diabetes", "low vitamin D or B12"],
      ["cancer", "heart failure", "kidney disease", "tuberculosis"],
      ["tiredness for weeks with no warning signs: routine, simple blood tests help", "any warning sign above: soon"])

guide("skin", "Rash or skin problem", [r"rash", r"itch", r"khujli", r"hives", r"spots", r"blister", r"eczema", r"skin", r"pimple", r"acne", r"ringworm", r"fungal", r"bite"],
      ["where it started and how it spread", "itchy or painful", "blisters or peeling", "whether it fades when a glass is pressed on it",
       "fever or feeling unwell", "a new medicine, food, soap or plant", "sores in the mouth, eyes or genitals", "others at home itching too, worse at night",
       "insect bites or new pets"],
      ["a rash that does not fade under a glass, with fever", "swelling of lips or tongue, or trouble breathing", "widespread blistering or peeling with sores in the mouth or eyes, especially after a new medicine",
       "red, hot, painful skin spreading fast with fever", "a painful blistering rash near the eye"],
      ["eczema", "contact dermatitis", "hives", "fungal infection such as ringworm", "heat rash", "scabies", "insect bites", "acne"],
      ["meningococcal infection", "cellulitis", "Stevens-Johnson syndrome", "shingles near the eye"],
      ["itchy rash, otherwise well: self_care or routine", "likely scabies: routine, the whole household needs prescription treatment", "spreading painful redness, or shingles: soon or urgent", "any warning sign above: emergency"],
      ["fungal infections and scabies are very common in hot humid places"])

guide("palpitations", "Palpitations", [r"palpitat", r"heart (is )?(racing|pounding|fluttering|beating fast|skipping)", r"racing heart", r"fast heart", r"heartbeat", r"dhadkan", r"irregular"],
      ["fast, slow, irregular or skipped beats", "how long each episode lasts", "starts and stops suddenly or gradually", "caffeine, energy drinks, alcohol, nicotine or decongestants",
       "stress", "chest pain, breathlessness or fainting with it", "weight loss, heat intolerance or tremor", "family history of sudden death or heart disease"],
      ["fainting or near fainting", "chest pain or breathlessness", "palpitations during exercise", "family history of sudden death under 40",
       "a very fast rate lasting more than 20 minutes"],
      ["extra or skipped beats", "anxiety", "caffeine or energy drinks", "a fast normal rhythm from fever, dehydration or anaemia", "overactive thyroid"],
      ["atrial fibrillation", "supraventricular tachycardia", "ventricular arrhythmia"],
      ["occasional skipped beats, otherwise well: routine", "an episode happening now that will not stop: urgent", "any warning sign above: emergency"])

guide("mood", "Low mood, anxiety or stress", [r"sad", r"depress", r"anxi", r"panic", r"stress", r"worr", r"low mood", r"nervous", r"overwhelm", r"cry", r"udaas", r"tension"],
      ["how long", "sleep and appetite", "losing interest in things they enjoy", "constant worry or panic attacks", "physical symptoms like a pounding heart",
       "recent stressful events", "alcohol or drug use", "who they can talk to", "whether they feel safe"],
      ["thoughts of ending their life or harming themselves", "cannot look after themselves", "hearing or seeing things others do not"],
      ["depression", "generalised anxiety", "panic disorder", "stress or burnout", "grief"],
      ["bipolar disorder", "thyroid problems", "psychosis"],
      ["mild symptoms for a short time: self_care with support", "symptoms most days for 2 weeks or more: routine",
       "struggling to cope or function: soon"])

guide("sleep", "Sleep problems", [r"insomnia", r"can'?t sleep", r"sleep", r"neend", r"snor", r"apnoea", r"apnea"],
      ["trouble falling asleep, staying asleep, or waking early", "how long", "caffeine, screens, alcohol, shift work", "snoring, gasping or choking at night",
       "sleepy in the day, or dozing while driving", "mood and worry", "restless legs in the evening", "pain or needing to pass urine at night"],
      ["falling asleep while driving", "stopping breathing at night as seen by a partner, with daytime sleepiness"],
      ["insomnia from stress or habits", "anxiety or low mood", "sleep apnoea", "restless legs"],
      ["narcolepsy"],
      ["most sleep problems: self_care or routine", "dozing while driving or likely sleep apnoea: soon"])

guide("periods", "Periods or pelvic pain", [r"period", r"menstru", r"pelvi", r"vagin", r"discharge", r"pcos", r"pcod", r"ovar", r"uter", r"cramps"],
      ["date of last period and chance of pregnancy", "whether periods are regular", "how heavy: soaking a pad in an hour, large clots",
       "how painful, and whether pain is new", "bleeding between periods, after sex, or after menopause", "discharge, itching or smell",
       "fever", "pain during sex", "contraception used", "acne, extra hair growth, weight change"],
      ["possible pregnancy with one-sided pain, bleeding, fainting or shoulder-tip pain", "very heavy bleeding with dizziness or fainting",
       "fever with pelvic pain", "bleeding after menopause"],
      ["period pain", "polycystic ovary syndrome", "fibroids", "endometriosis", "thrush or bacterial vaginosis", "stress or weight change"],
      ["ectopic pregnancy", "pelvic inflammatory disease", "ovarian cyst rupture or torsion", "cervical or womb cancer"],
      ["usual period pain: self_care", "heavy or irregular periods, or new pain pattern: routine", "bleeding after menopause: soon",
       "any warning sign above: urgent or emergency"])

guide("pregnancy", "Pregnancy", [r"pregnan", r"weeks pregnant", r"expecting", r"garbh", r"embaraz", r"baby (is )?(moving|kicking)"],
      ["how many weeks", "bleeding or fluid leaking", "tummy pain", "headache, vision changes, or swelling of face and hands",
       "the baby's movements", "fever", "vomiting and keeping fluids down", "itching on hands and feet"],
      ["any bleeding", "severe tummy pain", "severe headache, vision changes or face swelling after 20 weeks", "the baby moving less",
       "fluid leaking", "fever", "cannot keep fluids down"],
      ["morning sickness", "heartburn", "back ache", "constipation", "round-ligament pain"],
      ["miscarriage", "ectopic pregnancy", "pre-eclampsia", "placental problems", "obstetric cholestasis"],
      ["most worries in pregnancy: contact their midwife or maternity unit the same day (urgent)", "heavy bleeding or severe pain: emergency"])

guide("ear", "Ear problem", [r"\bear", r"kaan", r"hearing", r"tinnitus", r"ringing"],
      ["pain, discharge, or itching", "hearing loss, and whether it came suddenly", "fever", "recent cold or swimming", "ringing or dizziness",
       "swelling behind the ear", "face weakness"],
      ["sudden hearing loss in one ear", "red swelling behind the ear pushing it forward", "face weakness on one side"],
      ["outer-ear infection", "middle-ear infection after a cold", "earwax", "blocked Eustachian tube", "jaw-joint pain felt in the ear"],
      ["mastoiditis", "sudden sensorineural hearing loss"],
      ["ear pain after a cold, otherwise well: self_care for 2 to 3 days", "discharge or pain beyond 3 days: routine or soon",
       "sudden hearing loss: urgent (within 24 hours)"])

guide("eye", "Eye problem", [r"\beyes?\b", r"aankh", r"vision", r"blurr", r"conjunctiv", r"pink eye", r"floaters"],
      ["red, painful, itchy or sticky", "vision change", "light hurting the eye", "contact lenses", "injury or a chemical splash",
       "flashes, new floaters or a dark curtain", "headache or vomiting with it"],
      ["sudden loss of vision", "a painful red eye with blurred vision or haloes", "a chemical splash", "new flashes and floaters or a curtain over vision",
       "a contact-lens wearer with a painful red eye", "something hit the eye at speed"],
      ["conjunctivitis (viral, bacterial or allergic)", "dry eye", "stye", "a burst blood vessel on the white of the eye, which is painless and harmless"],
      ["acute glaucoma", "retinal detachment", "corneal ulcer", "uveitis"],
      ["sticky or itchy red eyes with normal vision: self_care", "pain or light sensitivity: soon", "any warning sign above: urgent or emergency"])

guide("dental", "Tooth or mouth problem", [r"tooth", r"teeth", r"daant", r"dental", r"gum", r"jaw", r"mouth ulcer", r"ulcer in (my )?mouth", r"wisdom"],
      ["which tooth and how long", "pain with hot, cold or biting", "swelling of the face or gum", "fever", "trouble opening the mouth or swallowing",
       "a mouth sore that has not healed for 3 weeks", "tobacco, gutka, paan or betel nut"],
      ["face swelling spreading towards the eye or neck", "trouble swallowing, breathing, or opening the mouth", "fever with dental swelling"],
      ["tooth decay", "dental abscess", "gum disease", "wisdom tooth", "sensitive teeth", "mouth ulcers"],
      ["spreading dental infection", "mouth cancer in tobacco or betel-nut users"],
      ["toothache: see a dentist (routine, or soon if swollen)", "a mouth sore over 3 weeks: routine but important", "any warning sign above: emergency"])

guide("leg", "Leg swelling or calf pain", [r"calf", r"leg (is )?swell", r"swollen (leg|ankle|feet|foot)", r"ankle swell", r"\bdvt\b", r"varicose", r"pair (me|mein)"],
      ["one leg or both", "sudden or gradual", "calf pain or tenderness, redness or warmth", "a recent long journey, operation, plaster cast, pregnancy or the pill",
       "breathlessness or chest pain", "heart, kidney or liver problems", "new blood pressure tablets such as amlodipine", "an injury"],
      ["one swollen painful calf", "with breathlessness or chest pain", "red, hot, spreading skin with fever"],
      ["swelling from heat or standing", "varicose veins", "medicine side effect", "injury", "Baker's cyst"],
      ["deep vein thrombosis", "pulmonary embolism", "heart failure", "cellulitis", "kidney disease"],
      ["both ankles slightly swollen at the end of the day: routine", "swelling that started with a new medicine: routine, to review it", "one swollen painful calf: urgent (same day)", "with breathlessness: emergency"])

guide("nerves", "Numbness, tingling or weakness", [r"numb", r"tingl", r"pins and needles", r"paraly", r"cant move", r"can't move", r"weak (arm|leg|hand|side)", r"facial droop", r"jhunjhun"],
      ["where exactly", "sudden or gradual", "one side of the body", "face, speech or vision affected", "both feet or hands in a glove pattern",
       "worse at night in thumb and fingers", "neck or back pain", "diabetes, a vegetarian diet or metformin", "around the lips and both hands during anxiety"],
      ["sudden weakness or numbness on one side, face drooping, or trouble speaking, even if it has passed", "weakness spreading up both legs",
       "numbness between the legs with bladder or bowel change"],
      ["carpal tunnel syndrome", "a trapped nerve in the neck or back", "vitamin B12 deficiency", "diabetic nerve damage", "over-breathing with anxiety"],
      ["stroke or mini-stroke (TIA)", "Guillain-Barre syndrome", "multiple sclerosis", "cauda equina syndrome"],
      ["slow tingling in hands or feet: routine", "symptoms that came and fully went: urgent (same day)", "any warning sign above happening now: emergency"])

guide("reflux", "Heartburn or indigestion", [r"heartburn", r"acid", r"reflux", r"indigest", r"burp", r"bloat", r"gerd", r"acidity", r"gas\b"],
      ["burning behind the breastbone, a sour taste", "after meals or lying down", "sweating, breathlessness or weakness with it", "spicy food, alcohol, smoking, coffee or late meals",
       "painkillers like ibuprofen or aspirin", "food sticking when swallowing", "weight loss", "vomiting", "black stool", "age and how new it is",
       "whether it comes with effort, like walking uphill"],
      ["food sticking on swallowing", "weight loss without trying", "vomiting blood or black stool", "constant vomiting",
       "new symptoms over 55", "discomfort that comes on with effort"],
      ["acid reflux", "functional indigestion", "gastritis", "H. pylori infection"],
      ["stomach ulcer", "oesophageal or stomach cancer", "angina mistaken for indigestion"],
      ["typical heartburn after meals: self_care", "most days for weeks, or over 55 and new: routine", "any warning sign above: soon or urgent"])

guide("constipation", "Constipation", [r"constipat", r"no (bowel|stool)", r"hard stool", r"kabz", r"straining"],
      ["how long and how different from usual", "blood in or on the stool", "weight loss", "tummy pain or swelling", "passing wind", "vomiting",
       "fibre, fluids and activity", "medicines like painkillers or iron", "age over 50 with a new change"],
      ["no stool or wind with vomiting and a swollen belly", "blood mixed in the stool with weight loss", "a lasting change in bowel habit over 50"],
      ["low fibre or fluids", "inactivity", "irritable bowel syndrome", "medicines", "haemorrhoids causing fear of pain"],
      ["bowel obstruction", "bowel cancer", "underactive thyroid"],
      ["short-term constipation: self_care", "a change lasting over 3 weeks, especially over 50: routine", "obstruction signs: emergency"])

guide("lump", "A new lump", [r"lump", r"swelling", r"gland", r"node", r"cyst", r"gaanth", r"growth"],
      ["where: neck, armpit, groin, breast, testicle or elsewhere", "how long, and whether it is growing", "size compared with a pea or a grape",
       "painful or painless", "soft and moves, or hard and fixed", "a recent infection nearby", "fever, night sweats or weight loss"],
      ["a lump growing quickly over weeks", "hard, fixed and painless", "with night sweats or weight loss", "a breast or testicle lump"],
      ["a gland swollen from an infection", "a fatty lump (lipoma)", "a skin cyst", "an abscess"],
      ["lymphoma", "breast or testicular cancer", "thyroid nodule"],
      ["a tender gland during an infection: self_care, recheck in 2 to 3 weeks", "a lump over 3 weeks, or any breast or testicle lump: routine (within 2 weeks)",
       "a painful red hot lump with fever: soon"])

guide("sexual", "Sexual health", [r"\bsti\b", r"\bstd\b", r"genital", r"penis", r"testic", r"discharge", r"sores? (down there|on my)", r"unprotected", r"herpes", r"warts"],
      ["discharge, sores, itching or pain", "burning on passing urine", "new or multiple partners and condom use", "fever or tummy pain",
       "chance of pregnancy", "testicle pain or swelling, and how fast it came"],
      ["sudden severe testicle pain", "fever with pelvic pain", "possible pregnancy with one-sided pain"],
      ["chlamydia or gonorrhoea", "thrush", "genital herpes", "genital warts", "bacterial vaginosis"],
      ["testicular torsion", "pelvic inflammatory disease", "HIV or syphilis"],
      ["symptoms after a new partner: soon, at a sexual health clinic", "possible HIV exposure in the last 72 hours: urgent, for PEP",
       "sudden testicle pain: emergency"])

guide("bite", "Animal bite or scratch", [r"\bdog", r"\bcat\b", r"monkey", r"\bbat\b", r"rabies", r"bit(e|ten) by", r"scratch(ed)? by", r"kutt[ae]"],
      ["which animal, and whether it is a pet with known vaccinations", "whether the skin was broken or the wound bled", "when it happened",
       "where on the body", "whether they washed it", "their tetanus and rabies vaccine history"],
      ["any bite or scratch that broke the skin from a dog, cat, monkey, bat or wild animal where rabies exists", "deep wounds, or bites on face, hands or genitals",
       "redness spreading or fever after a bite"],
      ["minor wound", "wound infection"],
      ["rabies", "tetanus"],
      ["wash the wound with soap and running water for 15 minutes", "skin broken where rabies exists: urgent, same day for rabies vaccine",
       "a minor scratch from a vaccinated pet in a rabies-free country: self_care"],
      ["rabies: dog bites are the main risk; any bite or scratch that breaks the skin needs rabies vaccine the same day, even if the dog looks healthy"])

guide("heat", "Heat illness", [r"\bheat", r"sun ?stroke", r"loo lag", r"too hot", r"overheat", r"heatwave"],
      ["how long they were in the heat and what they were doing", "headache, nausea, dizziness, cramps", "sweating or hot dry skin",
       "confusion or odd behaviour", "body temperature if measured", "drinking enough and passing urine"],
      ["confusion, fainting or a seizure", "hot dry skin with a very high temperature", "not improving within 30 minutes of cooling down"],
      ["heat exhaustion", "dehydration", "heat cramps"],
      ["heatstroke"],
      ["heat exhaustion improving with rest, shade and fluids: self_care", "not better within 30 minutes: urgent", "confusion or collapse: emergency"],
      ["heatwaves: heat exhaustion and heatstroke are common in summer"])

guide("weight", "Weight change or appetite", [r"weight loss", r"losing weight", r"lost weight", r"weight gain", r"appetite", r"thirst", r"thirsty"],
      ["how much and over how long", "trying to or not", "appetite", "very thirsty or passing a lot of urine", "night sweats or fever", "bowel changes or blood",
       "mood", "heat or cold intolerance, tremor"],
      ["weight loss without trying with night sweats, fever or a cough", "blood in stool or black stool", "very thirsty, passing a lot of urine, and losing weight"],
      ["stress or low mood", "diet change", "diabetes", "overactive or underactive thyroid"],
      ["cancer", "tuberculosis", "type 1 diabetes"],
      ["unexplained loss of over 5 percent in 6 months: soon", "thirst, frequent urine and weight loss: soon, a sugar test the same week"])

if __name__ == "__main__":
    ids = [g["id"] for g in G]
    assert len(ids) == len(set(ids))
    with open(OUT, "w", encoding="utf-8", newline="\n") as out:
        json.dump(G, out, ensure_ascii=False, indent=1)
    print(len(G), "guides")
