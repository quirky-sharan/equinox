"""Emergency and crisis detection that does not depend on the AI.

These rules run on every message before any model sees it. They are deliberately cautious: an unneeded
"call for help" costs a tap to dismiss, a missed one can cost a life. A mirror of these rules is NOT
kept in the browser; the server is the single source of truth.
"""
import re

_NEGATION = re.compile(
    r"\b(no|not|never|without|dont|don't|doesnt|doesn't|didnt|didn't|havent|haven't|isnt|isn't|arent|aren't|"
    r"denies|nahi|nahin|nahi hai|sin|none)\b[^.,;!?]{0,28}$", re.I)
_CLAUSE = re.compile(r"[.;!?\n]| but | however | lekin | pero ", re.I)

_CHEST = r"(chest|seene|seena|chhati|pecho)"
_BREATH = (r"(can'?t|cannot|cant|unable to|hard to|struggling to|difficult(y)? (to |in )?|trouble|short(ness)? of) ?breath"
           r"|(can'?t|cannot|cant) (catch my )?breath|gasping|saans nahi|saans lene me|no puedo respirar|difficulty breathing")

# (label shown to the person, patterns that must ALL appear somewhere in the message)
_EMERGENCIES: list[tuple[str, list[str]]] = [
    ("Chest pain with other warning signs", [
        rf"{_CHEST}.{{0,30}}(pain|pressure|tight|crush|squeez|heav|dard|dolor|hurt)|(pain|pressure|tightness|dard|dolor|heaviness).{{0,25}}{_CHEST}",
        rf"{_BREATH}|sweat|pasina|(left |my )?(arm|jaw|shoulder)|spread|radiat|faint|passed out|nause|vomit|dying|crushing|"
        r"squeezing|severe|worst|sudden|haath|sudor|brazo"]),
    ("Severe trouble breathing", [
        r"(can'?t|cannot|cant|unable to|struggling to) (breathe?|catch my breath|speak)|gasping|saans nahi (aa|le)|no puedo respirar|"
        r"(lips?|face|fingers?).{0,20}(blue|grey|gray)|choking"]),
    ("Possible stroke signs", [
        r"(face|mouth|smile).{0,20}(droop|numb|fall|crooked|one side)|slurr|can'?t (speak|talk) (properly|clearly)|"
        r"sudden(ly)?.{0,30}(weak|numb|paraly|can'?t (move|see)|confus|blind|vision)|"
        r"(one side|left side|right side|arm|leg).{0,25}(suddenly |gone )(weak|numb|dead|paraly)|worst headache|thunderclap"]),
    ("Heavy bleeding", [
        r"(bleed|blood).{0,30}(won'?t stop|not stopping|heavily|a lot|everywhere|pouring|gushing)|(vomit|cough|throw)\w*.{0,15}(up )?blood|"
        r"khoon ki ulti|black (tarry )?(stool|poop)|vomito sangre"]),
    ("Possible severe allergic reaction", [
        r"(throat|tongue|face|lips?).{0,20}(swell|swollen|clos)|(swell|swollen).{0,20}(throat|tongue|face|lips?)|anaphyla",
        r"allerg|\bate\b|\beat|sting|stung|\bbee|\bnuts?\b|peanut|breath|medicine|tablet|(can'?t|cannot|unable to) swallow|hives|rash|"
        r"itch|clos(ing|ed)|anaphyla|sudden|tongue|lips?|now\b"]),
    ("Loss of consciousness or seizure", [
        r"unconscious|passed out|blacked out|won'?t wake|not (waking|responding)|unresponsive|seizure|convuls|behosh|desmay"]),
    ("Possible poisoning or overdose", [
        r"overdos|took too many|swallowed (bleach|poison|acid|battery)|poisoned|(snake|scorpion).{0,8}(bit|bite|sting)|zeher|saanp"]),
    ("Possible sepsis or meningitis signs", [
        r"fever|bukhar|bukhaar|fiebre", r"stiff neck|neck.{0,15}stiff|confus|rash.{0,30}(doesn'?t|not) fade|purple (rash|spots)"]),
    ("Warning signs in pregnancy", [
        r"pregnan|garbhvati|embaraz", r"bleed|severe (pain|headache)|baby.{0,20}(not|stopped) mov|vision|swollen face|seizure|water broke"]),
    # "Severe stomach pain" alone is left to the AI and the summary: it is usually not an ambulance matter.
    ("Sudden, severe tummy pain", [
        r"(sudden(ly)? .{0,15}(severe|intense|terrible|sharp|unbearable|excruciating)|unbearable|worst|excruciating|agoni[sz]ing)"
        r".{0,25}(stomach|abdom|tummy|belly|\bpet\b)|(stomach|abdom|tummy|belly).{0,30}(unbearable|excruciating|rigid|rock hard|agoni[sz]ing)"]),
    ("Sudden testicle pain", [r"(testic|balls?\b|scrot).{0,25}(pain|swollen|twist)|(pain).{0,15}(testic|scrot)", r"sudden|severe|swollen|twist|vomit"]),
    ("Serious injury", [
        r"(head|neck|spine).{0,20}(injur|hit|trauma|crash).{0,60}(vomit|confus|sleepy|unconscious|can'?t move)|car (crash|accident)|electrocut|deep (cut|wound).{0,30}(bone|bleed)"]),
]

# Phrases about ending one's own life. "die", "dying" or "dead" alone are NOT here: frightened people with
# chest pain write "I feel like I'm dying", and they need an ambulance, not a helpline.
_CRISIS = re.compile(
    r"\b(kill(ing)? my ?self|end(ing)? (my (own )?life|it all)|suicid\w*|(want|wanna|going) (to )?die\b|"
    r"(don'?t|do not|dont) (want to|wanna) (live|be alive|exist)|better off dead|wish i (was|were) dead|"
    r"(hurt|harm|cut|cutting|hurting|harming)(ing)? my ?self|self[- ]?harm\w*|unalive|no reason to live|not worth living|"
    r"(nobody|no one|everyone) would (miss me|be better off)|take my (own )?life|"
    r"marna chahta|marna chahti|mar jana chahta|mar jana chahti|jeena nahi|khudkushi|aatmahatya|"
    r"quiero morir|suicidarme|matarme)", re.I)
_NOT_CRISIS = re.compile(r"(no|not|never|don'?t have|without) (any )?(\w+ )?(suicid|self[- ]?harm)|"
                         r"(don'?t|do not|dont) want to die|cut myself (while|with|on|shaving|cooking|chopping)|"
                         r"accidentally (cut|hurt)", re.I)


def _found(pattern: str, text: str) -> bool:
    for match in re.finditer(pattern, text, re.I):
        clause_start = max((m.end() for m in _CLAUSE.finditer(text, 0, match.start())), default=0)
        if not _NEGATION.search(text[clause_start:match.start()]):
            return True
    return False


def _normalise(text: str) -> str:
    return re.sub(r"[ \t]+", " ", text.replace("’", "'").replace("‘", "'")).lower()


def emergencies(text: str) -> list[str]:
    text = _normalise(text)
    return [label for label, patterns in _EMERGENCIES if all(_found(p, text) for p in patterns)]


def is_crisis(text: str) -> bool:
    text = _normalise(text)
    return bool(_CRISIS.search(_NOT_CRISIS.sub(" ", text)))
