import { Hero } from "@/components/landing/Hero";
import { About, Features, HowItWorks } from "@/components/landing/Sections";
import { EstimateWizard } from "@/components/estimate/EstimateWizard";

const Index = () => (
  <>
    <Hero />
    <Features />
    <section id="estimate" className="bg-hero">
      <div className="container py-16 md:py-20">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Estimate your costs</h2>
          <p className="mt-3 text-muted-foreground">Four short steps. You can change anything before you see your number.</p>
        </div>
        <EstimateWizard />
      </div>
    </section>
    <HowItWorks />
    <About />
  </>
);

export default Index;
