import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Projects from "@/components/Projects";
import About from "@/components/About";
import Contact from "@/components/Contact";
import AskAgent from "@/components/AskAgent";
import CursorField from "@/components/CursorField";
import { MotionProvider } from "@/components/ui";

export default function Home() {
  return (
    <MotionProvider>
      <main className="min-h-screen">
        <CursorField />
        <Navbar />
        <Hero />
        <Projects />
        <About />
        <Contact />
        <AskAgent />
      </main>
    </MotionProvider>
  );
}
