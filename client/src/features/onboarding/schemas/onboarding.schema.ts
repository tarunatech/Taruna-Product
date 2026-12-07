import { z } from 'zod';
import { PASSWORD_REGEX } from '@/features/auth/schemas/authSchema';

export const businessInfoSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().min(1, 'Last name is required').max(100),
  companyName: z.string().min(2, 'Company name is required').max(150),
  businessEmail: z.string().email('Please enter a valid business email'),
  phoneNumber: z.string().min(5, 'Phone number is required').max(30),
  country: z.string().min(1, 'Country is required'),
  language: z.string().min(1, 'Language is required'),
  companySize: z.string().min(1, 'Company size is required'),
  primaryInterest: z.string().min(1, 'Primary business interest is required'),
  password: z.string().optional(),
});

export function buildOnboardingBusinessSchema(requirePassword: boolean) {
  return businessInfoSchema.superRefine((data, ctx) => {
    if (!requirePassword) return;
    const pwd = data.password ?? '';
    if (!PASSWORD_REGEX.test(pwd)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['password'],
        message:
          'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
      });
    }
  });
}

export type BusinessInfoFormValues = z.infer<typeof businessInfoSchema>;

export const COUNTRY_OPTIONS = [
  'United States',
  'India',
  'United Kingdom',
  'Canada',
  'Australia',
  'Germany',
  'Singapore',
  'United Arab Emirates',
  'Other',
];

export const LANGUAGE_OPTIONS = ['English', 'Spanish', 'French', 'German', 'Hindi'];

export const COMPANY_SIZE_OPTIONS = [
  '1–10 employees',
  '11–50 employees',
  '51–200 employees',
  '201–500 employees',
  '500+ employees',
];

export const PRIMARY_INTEREST_OPTIONS = [
  'Use it in my company',
  'Offer ERP services to clients',
  'Evaluate for enterprise deployment',
  'Academic / Learning',
];
