// When any of this changes in substance, also change LEGAL_VERSION in backend/legal.py:
// that asks everyone to accept the new version.
export const UPDATED = '25 December 2026'
export const CONTACT = 'imsharansoni@gmail.com'

export const DISCLAIMER = {
  title: 'Medical disclaimer',
  lead: 'Pulse gives general health information. It is not a doctor, and it does not diagnose or treat.',
  sections: [
    ['Not medical advice', [
      'Pulse is an AI tool that helps you describe symptoms, understand what they could relate to, and prepare for a conversation with a health professional. Nothing in Pulse is a diagnosis, a prescription, medical advice or a second opinion.',
      'Using Pulse does not create a doctor and patient relationship with anyone. No doctor reviews your conversation.',
    ]],
    ['Not for emergencies', [
      'Never use Pulse in an emergency or wait for it to answer. Call your local emergency number straight away if you think a situation could be serious. 112 works from mobile phones in many countries.',
      'Pulse looks for some warning signs and shows an alert when it finds them. It will miss some. No alert does not mean you are safe.',
    ]],
    ['AI makes mistakes', [
      'Answers are written by AI models. They can be wrong, incomplete or out of date, even when they sound sure and even when they list sources. Always check with a qualified professional before acting on them.',
      'Never ignore, delay or stop professional care or prescribed medicine because of something you read in Pulse.',
    ]],
    ['Not a medical device', [
      'Pulse is an information service. It has not been assessed, approved or certified as a medical device by any regulator in any country.',
    ]],
    ['Sources and places', [
      'Health topics come from MedlinePlus, a service of the U.S. National Library of Medicine, and from fact sheets of the World Health Organization (WHO), used in shortened form under the CC BY-NC-SA 3.0 IGO licence. Neither MedlinePlus nor WHO endorses Pulse or has reviewed its answers.',
      'Nearby hospitals, clinics and pharmacies come from Geoapify and OpenStreetMap. We do not check, recommend or have any link with them. Phone them to confirm hours and services.',
    ]],
  ],
}

export const TERMS = {
  title: 'Terms of use',
  lead: 'The agreement between you and Pulse. Please read it; the parts about health are the most important.',
  sections: [
    ['Who we are', [
      `Pulse is run by Sharan Soni, an individual based in Ahmedabad, India ("Pulse", "we", "us"). You can write to ${CONTACT}.`,
      'By creating an account you accept these terms, the Medical disclaimer and the Privacy policy. If you do not agree, please do not use Pulse.',
    ]],
    ['Who can use Pulse', [
      'You must be 18 or older and use Pulse for yourself. Do not enter another person’s health information unless you are allowed to.',
      'If the law where you live does not allow a service like Pulse, you may not use it there.',
    ]],
    ['What Pulse is, and is not', [
      'Pulse gives general health information produced with AI. It does not provide medical advice, diagnosis or treatment, and it is not an emergency service. The Medical disclaimer is part of these terms.',
      'You are responsible for the decisions you make about your health and for seeking professional care.',
    ]],
    ['Your account', [
      'Give accurate details, keep your sign-in private, and tell us if you think someone else has used your account. You can delete your account at any time from your profile.',
    ]],
    ['Using Pulse fairly', ['You agree not to:', [
      'use Pulse to harm, harass or deceive anyone, or to break the law',
      'present Pulse’s answers as advice from a doctor',
      'try to break, overload, copy or get around the security or limits of Pulse',
      'collect data from Pulse automatically, or resell it',
      'use Pulse to make decisions about other people, such as for insurance, jobs or credit',
    ]]],
    ['AI booking calls', [
      'AI calls are a test feature for a small number of approved people and clinics. When you ask for one, an AI assistant phones the clinic, says that it is an AI, and shares the name, reason and preferred times you entered.',
      'A booking shown in Pulse is our reading of the call and can be wrong. Confirm it with the clinic. We are not responsible for what a clinic does.',
    ]],
    ['Your content', [
      'What you write stays yours. You allow us to store and process it to run Pulse for you.',
      'If the "Help improve Pulse" setting is on, you also allow us to use your finished assessments, without your name, email or account number, to test, train and improve Pulse. You can turn it off at any time. The Privacy policy explains this in full.',
    ]],
    ['Changes and availability', [
      'Pulse is free and provided as it is. It has daily limits, may be unavailable, and may change or close. We will try to give notice before closing so that you can download your data.',
      'If we change these terms in an important way, we will ask you to accept them again.',
      'We may suspend an account that breaks these terms or puts others at risk.',
    ]],
    ['Our responsibility to you', [
      'As far as the law allows, we make no promises that Pulse is accurate, complete, always available or right for your situation, and we are not liable for indirect losses, or for harm that comes from relying on Pulse in place of professional care.',
      'Because Pulse is free, our total liability to you is limited to 1,000 Indian rupees, as far as the law allows.',
      'Nothing in these terms limits liability that cannot legally be limited, such as for fraud or for death or injury caused by negligence, and nothing removes rights that consumer law gives you.',
    ]],
    ['Law and disputes', [
      'Please write to us first; most problems can be solved that way.',
      'These terms follow the laws of India, and the courts of Ahmedabad, Gujarat have jurisdiction. If you live somewhere whose consumer law lets you rely on local law or local courts, you keep that right.',
    ]],
  ],
}

export const PRIVACY = {
  title: 'Privacy policy',
  lead: 'What we collect, why, who helps us process it, and how to take it back.',
  sections: [
    ['In short', [[
      'Your health information is used to answer you. We never sell it and we show no ads.',
      'Your name and email are not sent to the AI models. What you write is, so leave out names and other identifying details.',
      'You can download or delete everything from your profile, yourself, at any time.',
      'You choose whether your assessments help improve Pulse.',
    ]]],
    ['Who is responsible', [
      `Sharan Soni, Ahmedabad, India, decides how your data is used (the "controller" or "data fiduciary") and also handles privacy questions and complaints: ${CONTACT}. We aim to answer within 30 days.`,
    ]],
    ['What we collect', [[
      'Account: name, email address, country, year of birth, and how you sign in. Google or Firebase handles your password; we never see it.',
      'Health information: your answers, the summaries Pulse writes, and anything you add to your health profile.',
      'Appointments: the name, reason and times you enter, and the written transcript and result of the call. We do not keep audio.',
      'Consent records: what you agreed to, which version and when.',
      'Location: only when you use the care finder. It is rounded to roughly 100 metres, sent to find places near you, and not saved to your account.',
      'Technical: short-lived counters that prevent abuse, and the usual server logs of our hosting provider, which include IP addresses.',
      'Visit statistics: which pages are opened, the site you came from, and your country, browser and type of device. Vercel Web Analytics counts these without cookies and does not keep anything that identifies you. It never receives what you write, your health information, or the ids of your checks.',
    ]]],
    ['Why we use it, and our legal ground', [[
      'To give you health information: with your explicit consent to process health data.',
      'To run your account and keep Pulse safe: because it is needed to provide the service and protect it.',
      'To count visits and see which pages help people: our legitimate interest in running and improving the site, using only the anonymous statistics above.',
      'To improve Pulse: only when "Help improve Pulse" is on. In the EU, EEA, UK and Switzerland it is off unless you turn it on.',
    ], 'You can withdraw consent at any time by changing the setting or deleting your account. This does not undo earlier use that was lawful.']],
    ['Helping improve Pulse', [
      'When this setting is on, we may use your finished assessments, the summary and your rating to test, train and improve Pulse’s AI. We remove your name, email and account number first. Text you typed can still contain details that point to you, so please avoid writing them.',
      'It also lets your assessments count in Trends, which shows a topic only when at least five different people share it.',
      'Turning the setting off removes your past assessments from any future use. We cannot take them out of a model that was already trained.',
    ]],
    ['Who processes data for us', [[
      'Google Firebase: sign-in.',
      'Vercel: hosting and anonymous visit statistics. Neon: database.',
      'Groq: runs the AI models. It receives your answers and the relevant parts of your profile (age, sex, country, conditions, medicines and similar), but not your name or email. When Groq is busy or unavailable, Cloudflare Workers AI, and after it OpenRouter, may step in with the same information. OpenRouter is set to pass it only to providers that do not keep it or train on it.',
      'Geoapify: finds places near you. OpenStreetMap: map images, which means it sees your IP address and the area you view.',
      'Vapi and its phone, voice and AI suppliers: only if you use AI booking calls.',
      'Your browser’s maker: if you use the microphone or read-aloud buttons, your browser may send speech to its own service, such as Google or Apple.',
    ], 'We also share data when the law requires it. We do not sell or rent personal data.']],
    ['Where your data goes', [
      'These companies work in several countries, including the United States, so your data may be processed outside your own. They commit to protecting it through their data protection terms, including standard contractual clauses where those apply.',
    ]],
    ['How long we keep it', [
      'Until you delete it. Deleting an assessment, appointment or your account removes it from our database straight away. Our providers’ backups and logs clear on their own schedule, normally within 30 days.',
    ]],
    ['How we protect it', [
      'Connections and the database are encrypted, each request checks who you are, and nobody can open another person’s records through Pulse. No system is perfectly safe. If a breach affects you, we will tell you and the authorities as the law requires.',
    ]],
    ['Your rights', [
      'Depending on where you live, you can ask to see, correct, download, delete or limit the use of your data, object to its use, withdraw consent, and name someone to act for you. Most of this is in your profile; for the rest, write to us. We never treat you worse for using these rights.',
      'You can also complain to your data protection authority, such as the Data Protection Board of India, the ICO in the UK, or your national authority in the EU.',
      'Pulse does not make automated decisions with legal effects about you.',
    ]],
    ['Cookies', [
      'We use no advertising or analytics cookies; visits are counted without cookies. Pulse keeps essentials such as your sign-in in your browser, and remembers your theme and voice settings between visits only if you allow it. The Cookie policy lists everything.',
    ]],
    ['Children', ['Pulse is for people aged 18 or over. If you think a child has used it, write to us and we will delete the account.']],
    ['Changes', ['If we change this policy in an important way, we will show it to you and ask again before you continue.']],
  ],
}

export const COOKIES = {
  title: 'Cookie policy',
  lead: 'What Pulse keeps in your browser, what it is for, and how to change it.',
  sections: [
    ['In short', [[
      'No advertising cookies and no tracking across websites. Visits are counted anonymously, without cookies.',
      'Pulse mostly uses your browser’s own storage, which works like cookies but is not sent with every request.',
      'You choose whether your preferences are remembered. Everything works either way.',
    ]]],
    ['Essential, always on', ['Pulse cannot work without these, so they do not need your permission:', [
      'Your sign-in, kept by Google Firebase until you sign out.',
      'A yes or no saying that you are signed in, so the home page shows the right button.',
      'Your cookie choice, so we don’t ask again.',
      'The first sentence you type on the home page. It stays in that tab only until your check starts.',
    ]]],
    ['Preferences, only if you agree', ['Without your permission these are forgotten when you close the tab:', [
      'Light or dark theme.',
      'Whether Pulse reads its questions aloud.',
    ]]],
    ['Other companies', [[
      'Google may set its own cookies in the window that opens when you choose "Continue with Google". Its own policy covers those.',
      'Vercel, our host, and OpenStreetMap, which supplies the maps, see your IP address as any website does. We do not ask them to track you.',
      'Vercel Web Analytics counts page visits for us without setting cookies or storing anything in your browser, and without identifying you.',
    ]]],
    ['Changing your mind', [
      'Use the switch at the top of this page at any time. You can also clear everything in your browser’s settings, which signs you out of Pulse.',
    ]],
  ],
}
