# Checks a handoff (HR-16) or a verdict (HR-18): its shape, which nothing enforces for a
# handoff in Phase 0, and the rules the schemas can't express (HR-34).
#
#   jq -r -f check.jq handoff-1.json
#   jq -r -f check.jq --slurpfile prior verdict-2.json handoff-3.json
#
# With `prior`, the previous review's verdict: a handoff must answer each of its blocking
# findings, and a verdict must check each of its findings.
# Prints "ok" and a summary, or one line per problem.

def handoffShape: {
  status: "string",
  requirements: "strings",
  vectors: ["vector", "file", "test"],
  notDone: ["item", "reason"],
  questions: ["about", "question", "options", "recommendation"],
  replies: ["finding", "response", "explanation"],
  prDescription: "string"
};

def verdictShape: {
  verdict: "string",
  findings: ["id", "severity", "rule", "file", "line", "explanation", "evidence"],
  vectorCoverage: ["vector", "test"],
  outOfScope: "strings",
  harnessChanges: "strings",
  previousFindings: ["finding", "resolved", "explanation"],
  questions: ["about", "question", "options", "recommendation"]
};

def shapeProblems($shape):
  . as $doc
  | (($shape | keys) - keys | .[] | "missing: \(.)"),
    (keys - ($shape | keys) | .[] | "not in the schema: \(.)"),
    ($shape | to_entries[] | .key as $key | .value as $want
      | select($doc | has($key)) | $doc[$key]
      | if $want == "string" then select(type != "string") | "\($key): not a string"
        elif type != "array" then "\($key): not a list"
        elif $want == "strings" then select(any(.[]; type != "string")) | "\($key): not all strings"
        else .[]
          | if type != "object" then "\($key): an item isn't an object"
            else select(keys != ($want | sort)) | "\($key): an item has the fields \(keys | join(", "))"
            end
        end);

def when(broken; message): if broken then message else empty end;

def prior: $ARGS.named.prior // [] | .[0] // {findings: []};
def blocking: map(select(.severity == "blocking"));

def oneOf($allowed; $what): . as $value | when($allowed | index($value) | not; "\($what): \($value)");

def handoffProblems:
  (.status | oneOf(["done", "needsOwner", "gaveUp"]; "status")),
  when(.status == "needsOwner" and .questions == []; "needsOwner with no question"),
  when(.status != "needsOwner" and .questions != []; "\(.status) with a question"),
  when(.status == "done" and .notDone != []; "done with something in notDone"),
  when(.status == "done" and .prDescription == ""; "done with no PR description"),
  when(.status == "gaveUp" and .notDone == []; "gaveUp with nothing in notDone"),
  (.replies[] | .finding as $id | .response | oneOf(["fixed", "disputed"]; "reply to \($id)")),
  ((prior.findings | blocking | map(.id)) - (.replies | map(.finding)) | .[] | "no reply to \(.)");

def verdictProblems:
  (.verdict | oneOf(["approve", "changesRequested", "needsOwner"]; "verdict")),
  when(.verdict == "needsOwner" and .questions == []; "needsOwner with no question"),
  when(.verdict != "needsOwner" and .questions != []; "\(.verdict) with a question"),
  when(.verdict == "approve" and (.findings | blocking) != []; "approve with a blocking finding"),
  when(.verdict == "approve" and any(.vectorCoverage[]; .test == "missing"); "approve with a missing vector"),
  when(.verdict == "changesRequested" and (.findings | blocking) == []; "changesRequested with no blocking finding"),
  ((prior.findings | map(.id)) - (.previousFindings | map(.finding)) | .[] | "previous finding not checked: \(.)");

def summary:
  if has("status") then
    "ok: \(.status), \(.vectors | length) vectors: \(.vectors | map(.vector) | join(", "))"
  else
    "ok: \(.verdict), \(.findings | blocking | length) blocking, \(.findings | map(select(.severity == "nit")) | length) nits, \(.vectorCoverage | length) vectors"
  end;

has("status") as $isHandoff
| [if $isHandoff then shapeProblems(handoffShape) else shapeProblems(verdictShape) end] as $shape
| if $shape != [] then $shape[]
  else
    [if $isHandoff then handoffProblems else verdictProblems end] as $problems
    | if $problems == [] then summary else $problems[] end
  end
