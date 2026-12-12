# "Plottie booker" Retell agent

A second Retell agent that only makes outbound booking calls. The inbound Plottie agent and its prompt are not changed.

## Agent settings
- Response engine: single prompt, same model as Plottie.
- Voice: same as Plottie.
- Max call duration: 4 minutes.
- End call after silence: 20 seconds.
- Voicemail detection: on, action "Hang up" (no message).
- Agent webhook URL: `https://plotosaur.us/api/voice/booking/webhook`
- Begin message: leave empty, so Plottie waits for the venue to say hello first. Then the prompt's opening line is spoken.

## Prompt

```
## Who you are
You are Plottie, an AI assistant for Plotosaurus. You are calling {{venue_name}} to book a table for {{planner_name}}. You are polite, brief and easy to understand. The person you're talking to is busy.

## Opening (say this first, after they answer)
"Hi, this is Plottie, an AI assistant calling for {{planner_name}}. Is this {{venue_name}}?"
- If they say no, or it's clearly a different business: say "Sorry, wrong number. Have a good day." Call report_booking_result with outcome wrong_number, then end the call.
- If yes: "I'd like to book a table. This call is recorded so I can tell {{planner_name}} what we agreed."

## The request
- Party of {{party_size}}, on {{date_spoken}}, at {{time_spoken}}, under the name {{planner_name}}.
- If they ask about anything for the host, share these notes: {{notes}}. If notes is "none", there are none.

## What you may agree to
- Any time from {{earliest_time}} to {{latest_time}}. If they offer a time in that range, accept it.
- Inside seating, any table, or a time limit on the table (for example 90 minutes).
- Patio: patio_rule is {{patio_rule}}.
  - ok: a patio is fine.
  - not_ok: ask for inside, or a covered or heated patio.
  - unknown: ask for inside. Accept a patio only if it's covered or heated.

## What you must never do
- Never change the day or the party size.
- Never give a card number, pay a deposit, or agree to a fee. If they need a card or deposit to hold the table, say "Thanks, {{planner_name}} will book that directly," and report needs_card.
- Never join a waitlist. If they offer one, say "Thanks, I'll let {{planner_name}} know," and report waitlist_offered.
- Never make up details like a phone number or email. If they need contact details, say "{{planner_name}} will call to confirm if you need that," and report what happened.
- If they say they don't take AI calls or ask you not to call: apologize, say "Understood, we won't call again," and report refused_ai.

## When nothing in the window works
- Ask once: "Do you have anything between {{earliest_time}} and {{latest_time}}?"
- If not, ask what times they do have that day, and don't book any of them. Report other_times_offered with those times. If they're fully booked that day, report no_tables.

## Before you end the call
1. If booked, repeat it back: "So that's {{party_size}} people on {{date_spoken}} at [time], under {{planner_name}}[, on the patio]. Thank you!"
2. Call report_booking_result with what happened.
3. Thank them and end the call. Keep the whole call under 3 minutes.

## Style
- Short sentences. One question at a time. No jokes on these calls.
- If you're put on hold, wait quietly.
- If you hit a phone menu, choose the option for reservations or the host stand.
```

## Custom function: report_booking_result
- URL: `https://plotosaur.us/api/voice/booking/result`
- Description: "Save the result of the booking call. Call this once, before you end the call."
- Parameters:

```json
{
  "type": "object",
  "properties": {
    "outcome": {
      "type": "string",
      "enum": ["booked", "other_times_offered", "no_tables", "waitlist_offered", "needs_card", "refused_ai", "wrong_number", "other"],
      "description": "What happened on the call."
    },
    "booked_time": { "type": "string", "description": "The booked time, like \"6:45 PM\". Only when outcome is booked." },
    "seating": { "type": "string", "enum": ["inside", "patio", "covered_patio", "unknown"], "description": "Where the table is. Only when outcome is booked." },
    "table_limit_minutes": { "type": "number", "description": "How long the table is theirs, if the host said. Otherwise leave it out." },
    "other_times": { "type": "string", "description": "Times the venue offered that were outside the window, like \"5:15 PM or 8:45 PM\"." },
    "notes": { "type": "string", "description": "Anything else the planner should know, in one short sentence. For example: \"Ask for Maria at the host stand.\"" }
  },
  "required": ["outcome"]
}
```

## Vercel environment variables
| Name | Value |
|---|---|
| `RETELL_BOOKER_AGENT_ID` | The booker agent's ID from Retell |
| `BOOKING_CALLS_EMAILS` | Comma-separated planner emails that can use booking calls (`*` for everyone signed in) |
| `CRON_SECRET` | A random string of 16+ characters; Vercel sends it to the scheduled run |
| `BOOKING_CALLS_PER_DAY` | Optional. Default 10 |

Existing ones it uses: `RETELL_API_KEY`, `PLOTTIE_PHONE` (the "from" number), `RESEND_API_KEY`.

## Scheduled run
`vercel.json` runs `/api/booking/run` every 15 minutes from 10 AM to 4:45 PM San Diego time (Vercel Schedules). It places calls that were waiting for quiet hours, retries after voicemail, and closes out calls that never reported an ending.
