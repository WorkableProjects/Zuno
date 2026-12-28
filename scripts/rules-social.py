"""Writes the rules for friends, messages and what players see of each other into database.rules.json (src/lib/social.ts uses them).
Only friends can write to each other, only your own friends can be added to a group, and a block ends all of it.
Run after scripts/rules-cosmetics.py: python3 scripts/rules-social.py. tests/rules-social.test.ts tries to get around every one of them."""
import json, pathlib
path = pathlib.Path(__file__).resolve().parent.parent / "database.rules.json"
rules = json.loads(path.read_text())
r = rules["rules"]

ADMIN = "(auth != null && auth.token.email_verified === true && auth.token.email.toLowerCase() === 'itzdutchs@gmail.com')"
ME = "auth != null && auth.uid === $uid"
has = lambda *p: "root" + "".join(f".child({x})" for x in p) + ".exists()"
q = lambda s: f"'{s}'"
NO = {".validate": False}
text = lambda n, lo=1: {".validate": f"newData.isString() && newData.val().length >= {lo} && newData.val().length <= {n}"}
NUM = {".validate": "newData.isNumber()"}
NOW = "newData.val() === now"

def blocked(a, b): return f"({has(q('blocks'), a, b)} || {has(q('blocks'), b, a)})"
MEMBER = f"(auth != null && {has(q('chats'), '$cid', q('members'), 'auth.uid')})"
CHAT = "root.child('chats').child($cid)"
GROUP = f"{CHAT}.child('kind').val() === 'group'"
# In a talk between two, both have to be friends still.
STILL = f"root.child('friends').child({CHAT}.child('a').val()).child({CHAT}.child('b').val()).exists()"
POST = f"({MEMBER} && ({GROUP} || {STILL}))"

r["requests"] = {"$uid": {".read": ME, "$from": {
    ".read": "auth != null && auth.uid === $from",
    ".write": "auth != null && ((!newData.exists() && (auth.uid === $uid || auth.uid === $from)) || (newData.exists() && !data.exists() && auth.uid === $from && $from !== $uid"
              f" && {has(q('usernames'), 'root.child(\'profiles\').child($uid).child(\'username\').val().toLowerCase()')} && !{blocked('$uid', '$from')} && !{has(q('friends'), '$uid', '$from')}"
              " && root.child('privacy').child($uid).child('requests').val() !== 'none'))",
    ".validate": "newData.hasChildren(['at'])", "at": {".validate": NOW}, "hi": text(80), "$other": NO}}}
r["sent"] = {"$uid": {".read": ME, "$to": {".write": "auth != null && (auth.uid === $uid || (auth.uid === $to && !newData.exists()))", **NUM}}}
r["friends"] = {"$uid": {".read": ME, "$other": {
    ".read": "auth != null && auth.uid === $other",
    # Whoever accepts writes both halves, and only while the request is there. Either one can end it.
    ".write": "auth != null && ((!newData.exists() && (auth.uid === $uid || auth.uid === $other)) || (!data.exists() && newData.exists()"
              f" && ((auth.uid === $uid && {has(q('requests'), '$uid', '$other')}) || (auth.uid === $other && {has(q('requests'), '$other', '$uid')})) && !{blocked('$uid', '$other')}))",
    ".validate": NOW}}}
r["blocks"] = {"$uid": {".read": ME, ".write": ME, "$other": {".validate": "newData.val() === true && $other !== $uid"}}}
r["privacy"] = {"$uid": {".read": "auth != null", ".write": ME,
    "requests": {".validate": "newData.val() === 'all' || newData.val() === 'none'"},
    "playtime": {".validate": "newData.val() === 'all' || newData.val() === 'friends' || newData.val() === 'none'"},
    "$other": NO}}
FRIEND = f"(auth != null && {has(q('friends'), '$uid', 'auth.uid')})"
r["presence"] = {"$uid": {".read": f"({ME}) || {FRIEND}", ".write": ME,
    "on": {".validate": "newData.isBoolean()"}, "at": NUM, "game": text(24), "say": text(60), "$other": NO}}
r["playtime"] = {"$uid": {".read": f"({ME}) || (auth != null && root.child('privacy').child($uid).child('playtime').val() === 'all') || ({FRIEND} && root.child('privacy').child($uid).child('playtime').val() !== 'none')", ".write": ME,
    "$game": {".validate": "$game.matches(/^[a-z0-9-]{1,24}$/) && newData.isNumber() && newData.val() >= 0 && newData.val() <= 1000000000"}}}

r["chats"] = {"$cid": {
    ".read": MEMBER,
    ".write": "auth != null && !data.exists() && newData.child('members').child(auth.uid).exists()",
    ".validate": "newData.hasChildren(['kind', 'members', 'at']) && (newData.child('kind').val() === 'group' ? ($cid.matches(/^g_[A-Za-z0-9_-]{8,40}$/) && newData.hasChildren(['owner', 'name']) && !newData.child('a').exists())"
                 " : ($cid === 'd_' + newData.child('a').val() + '_' + newData.child('b').val() && newData.child('a').val() < newData.child('b').val() && newData.child('members').child(newData.child('a').val()).exists() && newData.child('members').child(newData.child('b').val()).exists()))",
    "kind": {".validate": "newData.val() === 'dm' || newData.val() === 'group'"},
    "a": {".validate": "newData.isString() && (!data.exists() || newData.val() === data.val())"},
    "b": {".validate": "newData.isString() && (!data.exists() || newData.val() === data.val())"},
    "at": NUM,
    "name": {".write": f"{MEMBER} && {GROUP} && newData.exists()", **text(40)},
    # The one who made it, or whoever is still there once that one has left.
    "owner": {".write": f"{MEMBER} && {GROUP} && newData.exists() && (data.val() === auth.uid || !{CHAT}.child('members').child(data.val()).exists())", ".validate": "newData.isString() && newData.parent().child('members').child(newData.val()).exists()"},
    "members": {"$m": {
        ".write": f"{GROUP} && ((!newData.exists() && auth != null && (auth.uid === $m || ({MEMBER} && {CHAT}.child('owner').val() === auth.uid))) || (newData.exists() && !data.exists() && {MEMBER}))",
        ".validate": f"newData.isNumber() && (data.exists() || (auth != null && ($m === auth.uid || ({has(q('friends'), 'auth.uid', '$m')} && !{blocked('auth.uid', '$m')}))))"}},
    "pins": {"$mid": {".write": POST, ".validate": "newData.hasChildren(['by', 'at', 't'])", "by": {".validate": "newData.val() === auth.uid"}, "at": {".validate": NOW}, "t": text(120), "$other": NO}},
    "last": {".write": POST, ".validate": "newData.hasChildren(['by', 'at', 't', 'mid'])", "by": {".validate": "newData.val() === auth.uid"}, "at": {".validate": NOW}, "t": text(120), "mid": text(40), "k": text(10), "$other": NO},
    "$other": NO}}

SAME = "newData.child('at').val() === data.child('at').val()"
r["messages"] = {"$cid": {".read": MEMBER, ".indexOn": ["at"], "$mid": {
    # New, or your own changed: edited words, or taken back. Nobody can write as somebody else.
    ".write": f"{POST} && newData.exists() && newData.child('by').val() === auth.uid && (!data.exists() ? newData.child('at').val() === now : (data.child('by').val() === auth.uid && {SAME} && data.child('k').val() !== 'gone' && (newData.child('k').val() === 'gone' || (data.child('k').val() === 'text' && newData.child('k').val() === 'text'))))",
    ".validate": "$mid.length <= 40 && newData.hasChildren(['by', 'at', 'k'])",
    "by": {".validate": "newData.isString()"}, "at": NUM,
    "k": {".validate": "newData.isString() && newData.val().matches(/^(text|img|gif|sticker|ping|invite|sys|gone)$/)"},
    "t": text(1000), "re": text(40), "edited": NUM,
    "gif": {".validate": "newData.isString() && newData.val().length <= 300 && newData.val().matches(/^https:\\/\\/([a-z0-9-]+\\.)*(giphy\\.com|tenor\\.com|imgur\\.com)\\//)"},
    "sticker": {".validate": "newData.isString() && newData.val().matches(/^[a-z0-9-]{1,24}:[a-z]{1,8}$/)"},
    "w": NUM, "h": NUM,
    "room": {".validate": "newData.isString() && newData.val().matches(/^(hb|liar|rpg|bj|draw|feud)\\/[A-Z0-9]{5}$/)"},
    "$other": NO}}}
r["media"] = {"$cid": {"$mid": {".read": MEMBER,
    ".write": f"{POST} && ((newData.exists() && !data.exists()) || (!newData.exists() && root.child('messages').child($cid).child($mid).child('by').val() === auth.uid))",
    ".validate": "newData.isString() && newData.val().length <= 420000 && newData.val().matches(/^data:image\\/(jpeg|webp|png|gif);base64,/)"}}}
r["reactions"] = {"$cid": {".read": MEMBER, "$mid": {"$uid": {".write": f"auth != null && auth.uid === $uid && {POST}", ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 16 && root.child('messages').child($cid).child($mid).exists()"}}}}
for k in ("seen", "typing"):
    r[k] = {"$cid": {".read": MEMBER, "$uid": {".write": f"auth != null && auth.uid === $uid && {MEMBER}", **NUM}}}
# Which chats somebody is in. Whoever adds them puts it there, once; the member list decides, before or in the same write.
IN = "newData.parent().parent().parent().child('chats').child($cid).child('members')"
r["inbox"] = {"$uid": {".read": ME, "$cid": {".write": f"auth != null && ((auth.uid === $uid) || (newData.exists() && !data.exists() && {IN}.child(auth.uid).exists() && {IN}.child($uid).exists()))", **NUM}}}
r["chatmine"] = {"$uid": {".read": ME, ".write": ME, "$cid": {"mute": {".validate": "newData.val() === true"}, "streak": NUM, "day": NUM, "$other": NO}}}
r["reports"] = {".read": ADMIN, "$id": {".write": f"{ADMIN} || (auth != null && !data.exists() && newData.child('by').val() === auth.uid)",
    ".validate": "newData.hasChildren(['by', 'who', 'at', 'why'])", "by": {".validate": "newData.isString()"}, "who": text(128), "at": {".validate": NOW}, "why": text(200), "text": text(1000), "cid": text(200), "$other": NO}}
r["doors"] = {".read": "auth != null", "n": {".write": "auth != null", ".validate": "newData.isNumber() && newData.val() <= 100 && newData.val() === (data.exists() ? data.val() + 1 : 1)"}}

# 5,000 messages is a trophy.
r["profiles"]["$uid"]["achievements"]["$id"]["count"][".validate"] = "newData.isNumber() && newData.val() >= 0 && newData.val() <= 10000"
r["usernames"] = r.pop("usernames")
path.write_text(json.dumps(rules, indent=2, ensure_ascii=False) + "\n")
print("ok")
