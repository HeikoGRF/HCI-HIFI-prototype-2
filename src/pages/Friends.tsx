import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { UserPlus, Check, X, ArrowLeft, User } from "lucide-react";

export default function Friends() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<any>(null);
  const [searchEmail, setSearchEmail] = useState("");
  const [friends, setFriends] = useState<any[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [sentRequests, setSentRequests] = useState<any[]>([]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
      if (user) {
        loadFriends(user.id);
        loadPendingRequests(user.id);
        loadSentRequests(user.id);
      }
    });
  }, []);

  const loadFriends = async (userId: string) => {
    const { data } = await supabase
      .from("friendships")
      .select("*, profiles!friendships_addressee_id_fkey(id, username), profiles!friendships_requester_id_fkey(id, username)")
      .eq("status", "accepted")
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

    if (data) {
      const friendsData = data.map((f: any) => ({
        friendshipId: f.id,
        profile: f.requester_id === userId ? f.profiles : f.profiles,
      }));
      setFriends(friendsData);
    }
  };

  const loadPendingRequests = async (userId: string) => {
    const { data } = await supabase
      .from("friendships")
      .select("*, profiles!friendships_requester_id_fkey(id, username)")
      .eq("addressee_id", userId)
      .eq("status", "pending");

    setPendingRequests(data || []);
  };

  const loadSentRequests = async (userId: string) => {
    const { data } = await supabase
      .from("friendships")
      .select("*, profiles!friendships_addressee_id_fkey(id, username)")
      .eq("requester_id", userId)
      .eq("status", "pending");

    setSentRequests(data || []);
  };

  const sendFriendRequest = async () => {
    if (!user || !searchEmail.trim()) return;

    const { data: targetUser } = await supabase
      .from("profiles")
      .select("id")
      .ilike("username", searchEmail.trim())
      .single();

    if (!targetUser) {
      toast({ title: "User not found", variant: "destructive" });
      return;
    }

    if (targetUser.id === user.id) {
      toast({ title: "You cannot add yourself", variant: "destructive" });
      return;
    }

    const { error } = await supabase
      .from("friendships")
      .insert({ requester_id: user.id, addressee_id: targetUser.id, status: "pending" });

    if (error) {
      toast({ title: "Request already sent or exists", variant: "destructive" });
    } else {
      toast({ title: "Friend request sent!" });
      setSearchEmail("");
      loadSentRequests(user.id);
    }
  };

  const acceptRequest = async (friendshipId: string) => {
    const { error } = await supabase
      .from("friendships")
      .update({ status: "accepted" })
      .eq("id", friendshipId);

    if (!error) {
      toast({ title: "Friend request accepted!" });
      if (user) {
        loadFriends(user.id);
        loadPendingRequests(user.id);
      }
    }
  };

  const rejectRequest = async (friendshipId: string) => {
    const { error } = await supabase.from("friendships").delete().eq("id", friendshipId);

    if (!error) {
      toast({ title: "Friend request rejected" });
      if (user) loadPendingRequests(user.id);
    }
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-3xl font-bold">Friends</h1>
        </div>

        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Add Friend</h2>
          <div className="flex gap-2">
            <Input
              placeholder="Enter username..."
              value={searchEmail}
              onChange={(e) => setSearchEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendFriendRequest()}
            />
            <Button onClick={sendFriendRequest}>
              <UserPlus className="h-4 w-4 mr-2" />
              Send Request
            </Button>
          </div>
        </Card>

        <Tabs defaultValue="friends">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="friends">Friends ({friends.length})</TabsTrigger>
            <TabsTrigger value="pending">Requests ({pendingRequests.length})</TabsTrigger>
            <TabsTrigger value="sent">Sent ({sentRequests.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="friends" className="space-y-4">
            {friends.map((friend) => (
              <Card key={friend.friendshipId} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <User className="h-10 w-10 text-muted-foreground" />
                  <span className="font-medium">{friend.profile.username}</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/profile/${friend.profile.id}`)}
                >
                  View Profile
                </Button>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="pending" className="space-y-4">
            {pendingRequests.map((request) => (
              <Card key={request.id} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <User className="h-10 w-10 text-muted-foreground" />
                  <span className="font-medium">{request.profiles.username}</span>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => acceptRequest(request.id)}>
                    <Check className="h-4 w-4 mr-1" />
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => rejectRequest(request.id)}
                  >
                    <X className="h-4 w-4 mr-1" />
                    Reject
                  </Button>
                </div>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="sent" className="space-y-4">
            {sentRequests.map((request) => (
              <Card key={request.id} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <User className="h-10 w-10 text-muted-foreground" />
                  <span className="font-medium">{request.profiles.username}</span>
                </div>
                <span className="text-sm text-muted-foreground">Pending</span>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
