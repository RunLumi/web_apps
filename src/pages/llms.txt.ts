import { llmsTxtResponse } from '../lib/llms-txt-data';
import { defaultLocale } from '../lib/model';

export function GET() {
  return llmsTxtResponse(defaultLocale);
}
