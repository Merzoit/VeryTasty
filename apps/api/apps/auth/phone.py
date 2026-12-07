import re


def normalize_phone(value: str) -> str:
    """Normalize a Russian phone number to +7XXXXXXXXXX."""
    digits = re.sub(r'\D', '', value or '')
    if digits.startswith('8') and len(digits) == 11:
        digits = '7' + digits[1:]
    elif len(digits) == 10:
        digits = '7' + digits
    if not (len(digits) == 11 and digits.startswith('7')):
        raise ValueError('Некорректный номер телефона')
    return '+' + digits


def phone_digits(value: str) -> str:
    return re.sub(r'\D', '', value or '')


def lookup_variants(phone: str) -> list[str]:
    """Possible stored formats for the same Russian number."""
    digits = phone_digits(phone)
    if digits.startswith('8') and len(digits) == 11:
        digits7 = '7' + digits[1:]
    elif digits.startswith('7') and len(digits) == 11:
        digits7 = digits
    elif len(digits) == 10:
        digits7 = '7' + digits
    else:
        digits7 = digits

    variants = {
        phone,
        digits,
        '+' + digits if digits else '',
        digits7,
        '+' + digits7 if digits7 else '',
    }
    if digits7.startswith('7') and len(digits7) == 11:
        variants.add('8' + digits7[1:])
        variants.add('+8' + digits7[1:])
    return [item for item in variants if item]
