import { validateSpec, ProtocolError, SPEC_VERSION } from './protocol.js';

export const name = 'intelligent-ui';
export const inject = ['tools', 'systemPrompt'];

const DESCRIPTION = `Render a declarative interactive UI inside the conversation. Use this when an interactive calculator, comparison, planner, form, or chart communicates better than plain text; skip it for simple answers. Pass spec as a JSON object matching schema v0.1: {version:"0.1", title?, description?, initial?: {key: number|string|boolean}, root: Node}. Node types: stack{children,gap?:"sm"|"md"|"lg"}; grid{children,columns?:1..4}; text{text,tone?:"default"|"muted"|"strong"}; metric{label,value,hint?,suffix?,emphasis?:"primary"|"secondary"|"quiet"}; details{label,children:Node[],open?:boolean} (collapsed by default); switcher{labels:string[],children:Node[]} (2–4 distinct labels of up to 40 characters, one node per label, first shown); slider{bind,label,min,max,step?,suffix?}; number{bind,label,min?,max?,step?,suffix?}; select{bind,label,options:[{label,value}]}; toggle{bind,label}; button{label,variant?:"primary"|"secondary",action:{type:"reset"}|{type:"set",bind,value}}; table{columns:[{key,label}],rows:[{key:value}],caption?}; chart{kind:"bar"|"line",categories:string[],series:[{label,values:number[]}],height?,referenceLine?,referenceLabel?,showValues?}; callout{text,tone?:"info"|"warn"|"success"}; divider{}. Every bind must be declared in initial. Charts have built-in hover tooltips; use referenceLine for a baseline instead of a constant series. Metric values, table cells and chart data may be literals or {"expr":"monthly * 12"}. Expressions support + - * / % ^, parentheses, min/max/round/floor/ceil/abs/sqrt/pow, pi, and variables from initial. Do not emit HTML or JavaScript. Lead with one focal result (primary metric when useful). Group supporting metrics in a grid. Use details for optional inputs or methodology and switcher for alternate views of the same data, e.g. chart and table. Keep essential controls visible. Avoid redundant headings, dividers and repeated prose.`;

const PROMPT = `smart_ui renders an interactive interface below your answer. Respect the user's requested format, including text-only. When the user explicitly requests an in-chat interactive interface or asks you to use smart_ui, you MUST call smart_ui in that turn. Discussing the plugin alone is not a request to display it.
Use smart_ui proactively, even when the user does not mention charts or UI, if it helps them explore a decision or see a pattern:
- When changing assumptions affects a choice (loan terms, budget allocation, break-even), offer adjustable inputs linked to live results.
- When comparing alternatives across several criteria, use a compact comparison if it reveals tradeoffs more clearly than prose.
- When a trend, outlier or gap matters, plot the available measurements in a small chart.
Prefer a direct answer for a single calculation, simple facts, explanations, routine coding or troubleshooting. Skip a card that only repeats the answer. Use actual data or clearly labeled assumptions. Never invent observations to fill a chart. Put the complete JSON spec in one call and state the key takeaway briefly. Success confirms validation only. Do not claim the card was displayed.`;

export function apply(ctx) {
  ctx.tools.register({
    name: 'smart_ui',
    host: 'independent',
    description: DESCRIPTION,
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['spec'],
      properties: {
        spec: {
          type: 'object',
          description: 'A Smart UI v0.1 spec object: {version:"0.1", title?, description?, initial?: {...}, root: Node}. Not a JSON string. See the tool description for the component list.',
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['ok', 'version', 'title', 'summary'],
        properties: {
          ok: { type: 'boolean' },
          version: { type: 'string' },
          title: { type: 'string' },
          summary: { type: 'string' },
        },
      },
      render: (_args, value) => [{
        type: 'text',
        text: `Interactive UI validated: ${value.title}. Continue with only a short explanation if needed; do not repeat the UI data as plain text.`,
      }],
    },
    async execute(args) {
      let spec;
      try {
        spec = validateSpec(args?.spec);
      } catch (error) {
        if (error instanceof ProtocolError) throw new Error(`Invalid smart_ui spec: ${error.message}`);
        throw error;
      }
      const title = spec.title || 'Interactive UI';
      const summary = spec.description || `Validated ${title}`;
      return { ok: true, version: SPEC_VERSION, title, summary };
    },
    presentCall: args => ({ card: 'generic', title: 'Intelligent UI', kind: 'other', rawInput: args?.spec }),
  });

  ctx.systemPrompt.section({
    name: 'smart-ui',
    order: 9960,
    interpolate: false,
    text: PROMPT,
  });
}
