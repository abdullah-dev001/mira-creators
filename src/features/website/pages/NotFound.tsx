import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

export function NotFound() {
  return (
    <Container className="py-24 text-center sm:py-32">
      <p className="text-sm font-semibold text-plum">404</p>
      <h1 className="mt-2.5 text-[34px] leading-[1.1] text-aubergine sm:text-h1">Page not found</h1>
      <p className="mx-auto mt-5 max-w-[460px] text-[17px] leading-[1.6] text-ink-body">
        That page does not exist. Head back to the home page to see what we do.
      </p>
      <ButtonLink href="/" className="mt-8">
        Back to home
      </ButtonLink>
    </Container>
  );
}
