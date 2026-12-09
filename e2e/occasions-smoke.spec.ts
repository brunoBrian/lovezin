import { expect, test } from "@playwright/test";

const OCCASIONS = [
  { id: "casal", label: /para quem é essa história/i },
  { id: "maes", label: /para quem é essa história|para qual mãe/i },
  { id: "pais", label: /para quem é essa história|para qual pai/i },
  { id: "natal", label: /para quem é essa história|para quem/i },
  { id: "amizade", label: /para quem é essa história|para quem/i },
  { id: "aniversario", label: /para quem é essa história|para quem/i },
  { id: "meu-pet", label: /para quem é essa história|qual o nome/i },
];

for (const occasion of OCCASIONS) {
  test(`smoke: /criar/${occasion.id} loads and shows creator`, async ({
    page,
  }) => {
    await page.goto(`/criar/${occasion.id}`);

    // Creator shell should render with a heading or the interview
    await expect(
      page.getByRole("heading").first()
    ).toBeVisible({ timeout: 10_000 });

    // Should have step navigation
    await expect(
      page.getByText(/momentos|aparência|revisão/i).first()
    ).toBeVisible();
  });
}
