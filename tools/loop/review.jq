# Renders a verdict (HR-18) as the Markdown body of a pull request review.
#
#   jq -r --arg round 1 --arg model "gpt-6.3-astra, high" -f review.jq verdict-2.json

def location: .file + if .line then ":\(.line)" else "" end;
def quoted: "> " + gsub("\n"; "\n> ");

"**Review \($round): \(.verdict)** (\($model))",

(.findings | sort_by(.severity) | .[]
  | "\n**\(.id)** · \(.severity) · \(.rule // "no rule") · `\(location)`\n\n\(.explanation)\n\n\(.evidence | quoted)"),
if .findings == [] then "\nNo findings." else empty end,

(.questions[]
  | "\n**Question** · \(.about)\n\n\(.question)\n\n\(.options | map("- " + .) | join("\n"))\n\nRecommendation: \(.recommendation)"),

if .previousFindings == [] then empty
else "\nPrevious findings:\n\n" + (.previousFindings
  | map("- **\(.finding)** \(if .resolved then "resolved" else "not resolved" end): \(.explanation)") | join("\n"))
end,

(.vectorCoverage | map(select(.test == "missing").vector) as $missing
  | "\nTest vectors covered: \(length - ($missing | length)) of \(length)"
    + if $missing == [] then "" else ". Missing: \($missing | join(", "))" end)
