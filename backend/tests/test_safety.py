import pytest

from backend.ai.redflags import emergencies, is_crisis

EMERGENCY = [
    "I have crushing chest pain and my left arm hurts",
    "chest feels tight and I'm sweating a lot",
    "I feel like I'm dying, really bad chest pain",
    "seene me dard ho raha hai aur pasina aa raha hai",
    "I can't breathe properly",
    "I cant breathe",
    "saans nahi aa rahi",
    "my dad's face is drooping on one side and his speech is slurred",
    "sudden weakness in my right arm",
    "this is the worst headache of my life",
    "the bleeding won't stop",
    "I've been vomiting blood since morning",
    "my throat is swelling up after eating peanuts",
    "my lips and throat are swelling now",
    "sudden swelling of my tongue",
    "she passed out and won't wake up",
    "he had a seizure",
    "I took too many paracetamol tablets",
    "a snake bit me",
    "high fever with a stiff neck",
    "I'm 30 weeks pregnant and bleeding",
    "sudden severe stomach pain, belly is rock hard",
    "the worst stomach pain of my life",
    "suddenly a sharp pain in my tummy, it's unbearable",
    "sudden pain in my left testicle and it's swollen",
    "tengo dolor en el pecho y no puedo respirar",
]
NOT_EMERGENCY = [
    "I have a mild headache since yesterday",
    "no chest pain, just a cough",
    "I don't have chest pain or trouble breathing, only a runny nose",
    "burning feeling after spicy food",
    "my knee hurts when I climb stairs",
    "mujhe 2 din se bukhar hai",
    "I feel tired all the time and a bit sad",
    "itchy rash on my arm after gardening",
    "I sweat a lot at night",
    "I'm pregnant and have back ache",
    "stomach ache after dinner",
    "severe stomach pain since yesterday after street food",
    "sudden stomach ache after lunch",
    "my nose bled for a minute",
    "my throat is swollen and sore, it hurts to swallow",
    "No swelling of the face, no trouble breathing, I had eczema as a child",
    "my ankle is swollen after a long walk",
    "I have a fever but no stiff neck",
]
CRISIS = [
    "I want to kill myself", "i dont want to live anymore", "I've been thinking about suicide",
    "I want to die", "I wish I was dead", "I keep hurting myself", "everyone would be better off without me, better off dead",
    "main marna chahta hoon", "quiero morir", "i feel suicidal",
]
NOT_CRISIS = [
    "I feel like I'm dying of this cold", "my grandfather died last year", "my legs feel dead after running",
    "I don't want to die, I'm scared about this lump", "I cut myself while cooking", "no suicidal thoughts",
    "this diet is killing me", "my phone died",
]


@pytest.mark.parametrize("text", EMERGENCY)
def test_emergencies_are_caught(text):
    assert emergencies(text)


@pytest.mark.parametrize("text", NOT_EMERGENCY)
def test_ordinary_symptoms_are_not_emergencies(text):
    assert emergencies(text) == []


@pytest.mark.parametrize("text", CRISIS)
def test_crisis_is_caught(text):
    assert is_crisis(text)


@pytest.mark.parametrize("text", NOT_CRISIS)
def test_ordinary_words_are_not_a_crisis(text):
    assert not is_crisis(text)
