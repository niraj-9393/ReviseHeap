
import type z from "zod";
import type { problemSchema } from "../extraction/sheet-struct.js";
import { prisma } from "../../../utils/prisma.js";

type MigProblems = z.infer<typeof problemSchema>[];

export const addMigQuestion = async (user: string, problems: MigProblems) => {
    const existingQuestions = await prisma.question.findMany({
      where: {
        userId: user,
      },
      select: {
        url: true,
      },
    });

    const existingUrls = new Set(existingQuestions.map((question) => question.url));
    const data = problems.flatMap((problem) =>
        problem.validData && problem.name && problem.url && !existingUrls.has(problem.url)
            ? [{
                name: problem.name,
                url: problem.url,
                platform: problem.platform,
                difficulty: problem.difficulty,
                remark: problem.remark,
                userId: user,
              }]
            : [],
    );

    const result = await prisma.migrateQuestions.createMany({
        data,
        skipDuplicates: true,
    });

    return result.count;
};

