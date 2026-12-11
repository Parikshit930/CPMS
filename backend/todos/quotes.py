import hashlib

MOTIVATIONAL_QUOTES = [
    ("Success is the sum of small efforts, repeated day in and day out.", "Robert Collier"),
    ("You don't have to be extreme, just consistent.", "Unknown"),
    ("Focus on being productive instead of busy.", "Tim Ferriss"),
    ("Every task you finish today builds the confidence you carry tomorrow.", "Nexora Daily Spark"),
    ("Discipline is choosing between what you want now and what you want most.", "Abraham Lincoln"),
    ("Start where you are. Use what you have. Do what you can.", "Arthur Ashe"),
    ("Small progress is still progress. Keep stacking wins.", "Nexora Daily Spark"),
    ("The secret of getting ahead is getting started.", "Mark Twain"),
    ("Dream big. Start small. Act now.", "Robin Sharma"),
    ("Your future is created by what you do today, not tomorrow.", "Robert Kiyosaki"),
    ("Consistency turns average effort into extraordinary results.", "Nexora Daily Spark"),
    ("Don't watch the clock; do what it does. Keep going.", "Sam Levenson"),
    ("Great things are done by a series of small things brought together.", "Vincent Van Gogh"),
    ("Action is the foundational key to all success.", "Pablo Picasso"),
    ("You are one completed checklist away from a calmer mind.", "Nexora Daily Spark"),
    ("Excellence is not an act, but a habit.", "Aristotle"),
    ("Push yourself, because no one else is going to do it for you.", "Unknown"),
    ("The expert in anything was once a beginner.", "Helen Hayes"),
    ("Momentum begins the moment you finish the first hard task.", "Nexora Daily Spark"),
    ("It always seems impossible until it's done.", "Nelson Mandela"),
    ("Stay patient and trust your daily grind.", "Nexora Daily Spark"),
    ("Learn from yesterday, live for today, hope for tomorrow.", "Albert Einstein"),
    ("Work hard in silence; let your completed goals make the noise.", "Frank Ocean"),
    ("Little by little, a little becomes a lot.", "Tanzanian Proverb"),
    ("One finished task beats ten perfect plans.", "Nexora Daily Spark"),
    ("Believe you can and you're halfway there.", "Theodore Roosevelt"),
    ("Hard work beats talent when talent doesn't work hard.", "Tim Notke"),
    ("Make each day your masterpiece.", "John Wooden"),
    ("Success doesn't come from what you do occasionally; it comes from what you do consistently.", "Marie Forleo"),
    ("Your only limit is your mind.", "Unknown"),
    ("A year from now you will wish you had started today.", "Karen Lamb"),
    ("Do something today that your future self will thank you for.", "Sean Patrick Flanery"),
    ("Focus on the step in front of you, not the whole staircase.", "Nexora Daily Spark"),
    ("Winners are not people who never fail, but people who never quit.", "Unknown"),
    ("Energy flows where attention goes.", "Tony Robbins"),
    ("Today's discipline is tomorrow's freedom.", "Nexora Daily Spark"),
    ("Fall seven times, stand up eight.", "Japanese Proverb"),
    ("Clarity comes from action, not thought.", "Marie Forleo"),
    ("Don't stop when you're tired. Stop when you're done.", "Marilyn Monroe"),
    ("Small daily improvements over time lead to stunning results.", "Robin Sharma"),
    ("Every accomplished goal starts with the decision to try.", "Gail Devers"),
    ("Be stronger than your strongest excuse.", "Unknown"),
    ("Progress, not perfection, is what moves you forward.", "Nexora Daily Spark"),
    ("The best way to predict the future is to create it.", "Peter Drucker"),
    ("You are capable of more than you know.", "Glinda"),
    ("Stay hungry, stay foolish, keep shipping.", "Steve Jobs"),
    ("A calm, focused mind outperforms frantic effort every time.", "Nexora Daily Spark"),
    ("Quality means doing it right when no one is looking.", "Henry Ford"),
    ("Nothing will work unless you do.", "Maya Angelou"),
    ("Turn your 'one day' into 'day one'.", "Nexora Daily Spark"),
    ("Greatness is built in the quiet hours when nobody is clapping.", "Nexora Daily Spark"),
    ("Keep your eyes on the stars and your feet on the ground.", "Theodore Roosevelt"),
    ("What gets measured and finished gets mastered.", "Nexora Daily Spark"),
    ("Courage is one step ahead of fear.", "Coleman Young"),
    ("Finish strong—your last task of the day sets tomorrow's tone.", "Nexora Daily Spark"),
    ("Knowledge is power, but execution is superpower.", "Nexora Daily Spark"),
    ("Rise up, start fresh, see the bright opportunity in each new day.", "Unknown"),
    ("Doubt kills more dreams than failure ever will.", "Suzy Kassem"),
    ("Let your consistency inspire the whole campus.", "Nexora Daily Spark"),
    ("You didn't come this far to only come this far.", "Unknown"),
]


def pick_unique_daily_quote(user_id: int, claim_date, used_indices: set[int]) -> tuple[int, str, str]:
    """Pick a deterministic per-user, per-day motivational quote not previously shown to this user."""
    pool = [i for i in range(len(MOTIVATIONAL_QUOTES)) if i not in used_indices]
    if not pool:
        pool = list(range(len(MOTIVATIONAL_QUOTES)))
    digest = hashlib.sha256(f"{user_id}:{claim_date.isoformat()}:cpms-gift".encode('utf-8')).hexdigest()
    idx = pool[int(digest, 16) % len(pool)]
    text, author = MOTIVATIONAL_QUOTES[idx]
    return idx, text, author
