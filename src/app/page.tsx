import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Experience from "@/components/Experience";
import Projects from "@/components/Projects";
import Skills from "@/components/Skills";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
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
        <About />
        <Experience />
        <Projects />
        <Skills />
        <Contact />
        <Footer />
        <AskAgent />
      </main>
    </MotionProvider>
  );
}
