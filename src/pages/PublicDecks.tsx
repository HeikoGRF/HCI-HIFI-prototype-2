import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Search, Plus, Check, ArrowLeft, Heart, Filter } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function PublicDecks() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<any>(null);
  const [publicDecks, setPublicDecks] = useState<any[]>([]);
  const [savedDeckIds, setSavedDeckIds] = useState<Set<string>>(new Set());
  const [likedDeckIds, setLikedDeckIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState(() => {
    return sessionStorage.getItem('publicDecksSearch') || "";
  });
  const [selectedUniversity, setSelectedUniversity] = useState<string>("all");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
      if (user) {
        loadSavedDecks(user.id);
        loadLikedDecks(user.id);
      }
    });
    loadPublicDecks();

    // Subscribe to real-time like changes
    const channel = supabase
      .channel('public-deck-likes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'deck_likes'
        },
        async (payload) => {
          const { data: { user: currentUser } } = await supabase.auth.getUser();
          
          if (payload.eventType === 'INSERT') {
            const newLike = payload.new as { deck_id: string; user_id: string };
            setPublicDecks((prev) =>
              prev.map((d) =>
                d.id === newLike.deck_id ? { ...d, likes_count: (d.likes_count || 0) + 1 } : d
              )
            );
            if (currentUser && newLike.user_id === currentUser.id) {
              setLikedDeckIds((prev) => new Set(prev).add(newLike.deck_id));
            }
          } else if (payload.eventType === 'DELETE') {
            const deletedLike = payload.old as { deck_id: string; user_id: string };
            setPublicDecks((prev) =>
              prev.map((d) =>
                d.id === deletedLike.deck_id ? { ...d, likes_count: Math.max((d.likes_count || 1) - 1, 0) } : d
              )
            );
            if (currentUser && deletedLike.user_id === currentUser.id) {
              setLikedDeckIds((prev) => {
                const next = new Set(prev);
                next.delete(deletedLike.deck_id);
                return next;
              });
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadPublicDecks = async () => {
    const { data, error } = await supabase
      .from("decks")
      .select("*, profiles!decks_user_id_fkey(username)")
      .eq("is_public", true)
      .order("created_at", { ascending: false });

    if (error) {
      toast({ title: "Error loading public decks", variant: "destructive" });
    } else {
      setPublicDecks(data || []);
    }
    setLoading(false);
  };

  const loadSavedDecks = async (userId: string) => {
    const { data } = await supabase
      .from("user_saved_decks")
      .select("deck_id")
      .eq("user_id", userId);

    if (data) {
      setSavedDeckIds(new Set(data.map((d) => d.deck_id)));
    }
  };

  const loadLikedDecks = async (userId: string) => {
    const { data } = await supabase
      .from("deck_likes")
      .select("deck_id")
      .eq("user_id", userId);

    if (data) {
      setLikedDeckIds(new Set(data.map((d) => d.deck_id)));
    }
  };

  const toggleSaveDeck = async (deckId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!user) {
      toast({ title: "Please login to save decks", variant: "destructive" });
      return;
    }

    const isSaved = savedDeckIds.has(deckId);

    if (isSaved) {
      const { error } = await supabase
        .from("user_saved_decks")
        .delete()
        .eq("user_id", user.id)
        .eq("deck_id", deckId);

      if (!error) {
        setSavedDeckIds((prev) => {
          const next = new Set(prev);
          next.delete(deckId);
          return next;
        });
        toast({ title: "Deck removed from your dashboard" });
      }
    } else {
      const { error } = await supabase
        .from("user_saved_decks")
        .insert({ user_id: user.id, deck_id: deckId });

      if (!error) {
        setSavedDeckIds((prev) => new Set(prev).add(deckId));
        toast({ title: "Deck added to your dashboard" });
      }
    }
  };

  const toggleLikeDeck = async (deckId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!user) {
      toast({ title: "Please login to like decks", variant: "destructive" });
      return;
    }

    const isLiked = likedDeckIds.has(deckId);

    if (isLiked) {
      await supabase
        .from("deck_likes")
        .delete()
        .eq("user_id", user.id)
        .eq("deck_id", deckId);
      // Real-time subscription will handle state updates
    } else {
      await supabase
        .from("deck_likes")
        .insert({ user_id: user.id, deck_id: deckId });
      // Real-time subscription will handle state updates
    }
  };

  const handleDeckClick = (deckId: string) => {
    sessionStorage.setItem("deckDetailsReferrer", "/public-decks");
    navigate(`/deck/${deckId}`);
  };

  // Save search query to session storage
  useEffect(() => {
    sessionStorage.setItem('publicDecksSearch', searchQuery);
  }, [searchQuery]);

  const filteredDecks = publicDecks.filter(
    (deck) => {
      const matchesSearch = deck.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        deck.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        deck.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        deck.school_name?.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesUniversity = selectedUniversity === "all" || deck.school_name === selectedUniversity;
      const matchesSubject = selectedSubject === "all" || deck.subject === selectedSubject;
      
      return matchesSearch && matchesUniversity && matchesSubject;
    }
  );

  // Get unique universities and subjects for filters
  const universities = Array.from(new Set(publicDecks.map(d => d.school_name).filter(Boolean))).sort();
  const subjects = Array.from(new Set(publicDecks.map(d => d.subject).filter(Boolean))).sort();

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl font-bold">Browse Public Decks</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Search by university and subject to find study materials
            </p>
          </div>
        </div>

        <div className="mb-6 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
            <Input
              placeholder="Search by university, subject, title, or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Filters */}
          <div className="flex gap-3 items-center flex-wrap">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={selectedUniversity} onValueChange={setSelectedUniversity}>
              <SelectTrigger className="w-[240px]">
                <SelectValue placeholder="All Universities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Universities</SelectItem>
                {universities.map((uni) => (
                  <SelectItem key={uni} value={uni}>
                    {uni}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedSubject} onValueChange={setSelectedSubject}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="All Subjects" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Subjects</SelectItem>
                {subjects.map((subj) => (
                  <SelectItem key={subj} value={subj}>
                    {subj}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {(selectedUniversity !== "all" || selectedSubject !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedUniversity("all");
                  setSelectedSubject("all");
                }}
              >
                Clear Filters
              </Button>
            )}

            <Badge variant="secondary" className="ml-auto">
              {filteredDecks.length} {filteredDecks.length === 1 ? 'deck' : 'decks'}
            </Badge>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">Loading...</div>
        ) : filteredDecks.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">
              {searchQuery 
                ? `No decks found matching "${searchQuery}"`
                : "No public decks available"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDecks.map((deck) => (
              <Card 
                key={deck.id} 
                className="p-6 hover:border-primary transition-colors cursor-pointer"
                onClick={() => handleDeckClick(deck.id)}
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg mb-1">{deck.title}</h3>
                    <p className="text-sm text-muted-foreground mb-2">
                      by {deck.profiles?.username || "Anonymous"}
                      {deck.school_name && (
                        <span className="text-xs ml-1">• {deck.school_name}</span>
                      )}
                    </p>
                    <div className="flex gap-2 items-center flex-wrap">
                      {deck.subject && (
                        <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded">
                          {deck.subject}
                        </span>
                      )}
                      {savedDeckIds.has(deck.id) && (
                        <span className="text-xs bg-secondary/50 text-secondary-foreground px-2 py-1 rounded flex items-center gap-1">
                          <Check className="h-3 w-3" />
                          Added
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                
                <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                  {deck.description || "No description"}
                </p>

                <div className="flex gap-2 items-center">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeckClick(deck.id);
                    }}
                  >
                    View
                  </Button>
                  <Button
                    variant={savedDeckIds.has(deck.id) ? "secondary" : "default"}
                    size="sm"
                    onClick={(e) => toggleSaveDeck(deck.id, e)}
                  >
                    {savedDeckIds.has(deck.id) ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    variant={likedDeckIds.has(deck.id) ? "default" : "outline"}
                    size="sm"
                    onClick={(e) => toggleLikeDeck(deck.id, e)}
                    className="flex items-center gap-1"
                  >
                    <Heart className={`h-4 w-4 ${likedDeckIds.has(deck.id) ? "fill-current" : ""}`} />
                    <span className="text-xs">{deck.likes_count || 0}</span>
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
