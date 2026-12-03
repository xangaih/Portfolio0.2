import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Experience from "@/components/Experience";
import Projects from "@/components/Projects";
import Contact from "@/components/Contact";
import AskAgent from "@/components/AskAgent";
import Background from "@/components/Background";
import { MotionProvider } from "@/components/ui";

export default function Home() {
  return (
    <MotionProvider>
      <main className="min-h-screen">
        <Background />
        <Navbar />
        <Hero />
        <About />
        <Experience />
        <Projects />
        <Contact />
        <AskAgent />
      </main>
    </MotionProvider>
  );
}
