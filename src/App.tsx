import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import DeckDetails from "./pages/DeckDetails";
import CreateDeck from "./pages/CreateDeck";
import DeckEdit from "./pages/DeckEdit";
import Study from "./pages/Study";
import Statistics from "./pages/Statistics";
import PublicDecks from "./pages/PublicDecks";
import Friends from "./pages/Friends";
import Profile from "./pages/Profile";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/statistics" element={<Statistics />} />
          <Route path="/public-decks" element={<PublicDecks />} />
          <Route path="/friends" element={<Friends />} />
          <Route path="/profile/:userId" element={<Profile />} />
          <Route path="/deck/new" element={<CreateDeck />} />
          <Route path="/deck/:deckId" element={<DeckDetails />} />
          <Route path="/deck/:deckId/edit" element={<DeckEdit />} />
          <Route path="/study/:deckId/:subtopicId" element={<Study />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
