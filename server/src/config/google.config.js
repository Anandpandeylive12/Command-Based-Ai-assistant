import dotenv from 'dotenv';
dotenv.config();

export const config = {
  googleApiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  model: process.env.ORBITAI_MODEL ,
  temperature: 0.7,
  maxTokens: 2048
};
