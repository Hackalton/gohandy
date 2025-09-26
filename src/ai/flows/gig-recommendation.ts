'use server';

/**
 * @fileOverview A gig recommendation AI agent.
 *
 * - getGigRecommendations - A function that handles the gig recommendation process.
 * - GigRecommendationsInput - The input type for the getGigRecommendations function.
 * - GigRecommendationsOutput - The return type for the getGigRecommendations function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GigRecommendationsInputSchema = z.object({
  searchHistory: z
    .string()
    .describe('The user search history, comma separated.'),
  viewedGigs: z
    .string()
    .describe('The gigs the user has viewed, comma separated.'),
});
export type GigRecommendationsInput = z.infer<typeof GigRecommendationsInputSchema>;

const GigRecommendationsOutputSchema = z.object({
  recommendations: z
    .string()
    .describe('Recommended gigs based on user history.'),
});
export type GigRecommendationsOutput = z.infer<typeof GigRecommendationsOutputSchema>;

export async function getGigRecommendations(input: GigRecommendationsInput): Promise<GigRecommendationsOutput> {
  return gigRecommendationsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'gigRecommendationsPrompt',
  input: {schema: GigRecommendationsInputSchema},
  output: {schema: GigRecommendationsOutputSchema},
  prompt: `You are a recommendation engine that provides gig recommendations to the user.

You will use the user's search history and viewed gigs to generate gig recommendations.

User Search History: {{{searchHistory}}}
Viewed Gigs: {{{viewedGigs}}}

Recommendations:`,
});

const gigRecommendationsFlow = ai.defineFlow(
  {
    name: 'gigRecommendationsFlow',
    inputSchema: GigRecommendationsInputSchema,
    outputSchema: GigRecommendationsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
