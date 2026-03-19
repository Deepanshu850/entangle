const { z } = require('zod');

const signupSchema = z.object({
  name: z.string().min(2).max(100).trim(),
  email: z.string().email().max(255).trim().toLowerCase(),
  password: z.string().min(6).max(100),
});

const loginSchema = z.object({
  email: z.string().email().max(255).trim().toLowerCase(),
  password: z.string().min(1).max(100),
});

const profileUpdateSchema = z.object({
  age: z.number().int().min(18).max(120).optional(),
  gender: z.enum(['male', 'female', 'non-binary', 'other']).optional(),
  city: z.string().max(100).optional(),
  bio: z.string().max(1000).optional(),
  profession: z.string().max(200).optional(),
  intention: z.enum(['Relationship', 'Something casual', 'Dont know yet', "Don't know yet", 'Marriage-minded']).optional(),
  interests: z.array(z.string().max(50)).max(20).optional(),
});

const chatMessageSchema = z.object({
  content: z.string().min(1).max(2000).trim(),
});

const reportSchema = z.object({
  reason: z.string().min(1).max(100),
  details: z.string().max(1000).optional(),
});

const vibeAnswerSchema = z.object({
  questionIndex: z.number().int().min(0).max(7),
  answerIndex: z.number().int().min(0).max(3),
});

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: result.error.issues.map(i => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      });
    }
    req.validated = result.data;
    next();
  };
}

module.exports = {
  signupSchema,
  loginSchema,
  profileUpdateSchema,
  chatMessageSchema,
  reportSchema,
  vibeAnswerSchema,
  validate,
};
