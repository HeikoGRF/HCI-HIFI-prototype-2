import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Brain, Zap, Target, Users, Sparkles, ArrowRight } from "lucide-react";

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 gradient-hero opacity-10" />
        <div className="container mx-auto px-4 py-12 sm:py-20 lg:py-32 relative">
          <div className="max-w-4xl mx-auto text-center space-y-6 sm:space-y-8 animate-fade-in">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-primary/10 text-primary text-sm sm:text-base font-medium">
              <Sparkles className="w-3 h-3 sm:w-4 sm:h-4" />
              <span>Smart Learning, Faster Results</span>
            </div>
            
            <h1 className="text-3xl sm:text-5xl lg:text-7xl font-bold tracking-tight px-4">
              Master Anything with{" "}
              <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                FlashMind
              </span>
            </h1>
            
            <p className="text-base sm:text-xl text-muted-foreground max-w-2xl mx-auto px-4">
              The collaborative flashcard platform that adapts to your learning style. 
              Study smarter with spaced repetition, gamification, and AI-powered insights.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center px-4">
              <Button 
                size="lg" 
                className="text-base sm:text-lg px-6 sm:px-8 shadow-glow"
                onClick={() => navigate("/auth")}
              >
                Get Started Free
                <ArrowRight className="ml-2 w-4 h-4 sm:w-5 sm:h-5" />
              </Button>
              <Button 
                size="lg" 
                variant="outline" 
                className="text-base sm:text-lg px-6 sm:px-8"
                onClick={() => navigate("/auth")}
              >
                Sign In
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-12 sm:py-20 border-t bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-10 sm:mb-16">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-3 sm:mb-4">
              Everything You Need to Excel
            </h2>
            <p className="text-muted-foreground text-sm sm:text-lg">
              Powerful features designed for serious learners
            </p>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-8">
            <div className="bg-card p-4 sm:p-6 rounded-2xl shadow-card border-l-4 border-l-primary">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl gradient-primary flex items-center justify-center mb-3 sm:mb-4">
                <Brain className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
              <h3 className="text-lg sm:text-xl font-semibold mb-2">Spaced Repetition</h3>
              <p className="text-sm sm:text-base text-muted-foreground">
                Scientific algorithm that optimizes your review schedule for maximum retention
              </p>
            </div>
            
            <div className="bg-card p-6 rounded-2xl shadow-card border-l-4 border-l-secondary">
              <div className="w-12 h-12 rounded-xl gradient-secondary flex items-center justify-center mb-4">
                <Zap className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Gamification</h3>
              <p className="text-muted-foreground">
                Track streaks, earn XP, level up, and stay motivated with achievement rewards
              </p>
            </div>
            
            <div className="bg-card p-6 rounded-2xl shadow-card border-l-4 border-l-accent">
              <div className="w-12 h-12 rounded-xl gradient-success flex items-center justify-center mb-4">
                <Target className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Smart Goals</h3>
              <p className="text-muted-foreground">
                Set exam dates and get adaptive study plans that adjust to your progress
              </p>
            </div>
            
            <div className="bg-card p-6 rounded-2xl shadow-card border-l-4 border-l-primary">
              <div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center mb-4">
                <Users className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Collaborate</h3>
              <p className="text-muted-foreground">
                Share decks, track friend progress, and learn together as a community
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center space-y-8 bg-card p-12 rounded-3xl shadow-elevated border">
            <h2 className="text-3xl lg:text-5xl font-bold">
              Ready to Transform Your Learning?
            </h2>
            <p className="text-xl text-muted-foreground">
              Join thousands of students who are mastering their subjects faster with FlashMind
            </p>
            <Button 
              size="lg" 
              className="text-lg px-8 shadow-glow"
              onClick={() => navigate("/auth")}
            >
              Start Learning Now
              <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8 bg-muted/30">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>© 2024 FlashMind. Built for learners, by learners.</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;