
// src/ai/flows/filter-abusive-language.ts
'use server';
/**
 * @fileOverview A flow to filter abusive language from messages.
 *
 * - filterAbusiveLanguage - A function that filters abusive language from a given text.
 * - FilterAbusiveLanguageInput - The input type for the filterAbusiveLanguage function.
 * - FilterAbusiveLanguageOutput - The standard output type from the AI model.
 * - FilterAbusiveLanguageResponse - The actual return type of the exported function, may include error details.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const FilterAbusiveLanguageInputSchema = z.object({
  text: z.string().describe('The text to filter for abusive language.'),
});
export type FilterAbusiveLanguageInput = z.infer<typeof FilterAbusiveLanguageInputSchema>;

const FilterAbusiveLanguageOutputSchema = z.object({
  filteredText: z
    .string()
    .describe('The filtered text, with abusive language replaced.'),
  isAbusive: z.boolean().describe('Whether the input text contains abusive language.'),
});
export type FilterAbusiveLanguageOutput = z.infer<typeof FilterAbusiveLanguageOutputSchema>;

// New response type that includes potential error information
export type FilterAbusiveLanguageResponse = 
  | (FilterAbusiveLanguageOutput & { error?: undefined; isServiceError?: false }) // Success case
  | { 
      error: string; 
      isServiceError: boolean; 
      // Provide fallback values matching FilterAbusiveLanguageOutput structure for type consistency
      filteredText: string; 
      isAbusive: boolean; 
    };

export async function filterAbusiveLanguage(
  input: FilterAbusiveLanguageInput
): Promise<FilterAbusiveLanguageResponse> {
  try {
    const output = await internalFilterAbusiveLanguageFlow(input);
    return { ...output, error: undefined, isServiceError: false };
  } catch (error: any) {
    let detailedErrorMessage = "An unexpected error occurred during filtering.";
    if (error && error.message) {
        // Try to extract a more specific message, but keep it concise for client display
        detailedErrorMessage = `Filtering error: ${error.message.substring(0,150)}${error.message.length > 150 ? '...' : ''}`;
    }
    
    // Log the full error server-side for more detailed debugging
    console.error("[SERVER] Unexpected error in filterAbusiveLanguage:", error); 
    
    // Specific checks for common API/service issues
    if (error.message && (error.message.includes("API key not valid") || error.message.includes("Quota exceeded") || error.message.includes("Billing account not configured"))) {
        return {
            error: "AI service configuration issue. Please check server logs or API key.",
            isServiceError: true, 
            filteredText: input.text,
            isAbusive: false,
        };
    }
    if (error.message && (error.message.includes("503") || error.message.toLowerCase().includes("overloaded") || error.message.toLowerCase().includes("service unavailable"))) {
      console.warn("[SERVER] Service overload or unavailable in filterAbusiveLanguage:", error.message);
      return {
        error: "AI service is temporarily overloaded or unavailable. Please try again later.",
        isServiceError: true,
        filteredText: input.text, 
        isAbusive: false,        
      };
    }

    // For other unexpected errors, return the more detailed message if available
    return {
      error: detailedErrorMessage, 
      isServiceError: false, 
      filteredText: input.text, 
      isAbusive: false,        
    };
  }
}

const filterAbusiveLanguagePrompt = ai.definePrompt({
  name: 'filterAbusiveLanguagePrompt',
  input: {schema: FilterAbusiveLanguageInputSchema},
  output: {schema: FilterAbusiveLanguageOutputSchema},
  prompt: `You are an AI assistant specializing in filtering abusive language from text messages.

  Analyze the input text and determine if it contains any abusive language, hate speech, or offensive content.

  If the text is clean, return the original text in the filteredText field and set isAbusive to false.

  If the text contains abusive language, replace the abusive words with asterisks (*) to mask the offensive content and set isAbusive to true.

  Input Text: {{{text}}}`,
  config: {
    safetySettings: [
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
    ],
  },
});

const internalFilterAbusiveLanguageFlow = ai.defineFlow(
  {
    name: 'filterAbusiveLanguageFlow', // This is the name registered with Genkit
    inputSchema: FilterAbusiveLanguageInputSchema,
    outputSchema: FilterAbusiveLanguageOutputSchema, // The AI model will attempt to produce this
  },
  async (flowInput: FilterAbusiveLanguageInput): Promise<FilterAbusiveLanguageOutput> => {
    // The try-catch here is primarily for errors during the prompt execution itself (e.g., schema parsing by Genkit, direct API errors from Google).
    // These errors will be re-thrown to be handled by the main `filterAbusiveLanguage` function's try-catch.
    try {
        const { output } = await filterAbusiveLanguagePrompt(flowInput);
        if (!output) {
            // This case might happen if the model fails to adhere to the output schema or if there's an unexpected issue (e.g. content safety block without error)
            console.warn("[SERVER] FilterAbusiveLanguagePrompt returned undefined output. Input (first 50 chars):", flowInput.text.substring(0, 50));
            // Return a "safe" default, adhering to the OutputSchema
            return {
                filteredText: flowInput.text, 
                isAbusive: false, 
            };
        }
        return output;
    } catch (promptError: any) {
        console.error("[SERVER] Error during filterAbusiveLanguagePrompt execution inside internalFilterAbusiveLanguageFlow. Input (first 50 chars):", flowInput.text.substring(0,50), "Error:", promptError.message);
        // Re-throw the error to be caught and processed by the outer `filterAbusiveLanguage` function's error handler
        throw promptError;
    }
  }
);
