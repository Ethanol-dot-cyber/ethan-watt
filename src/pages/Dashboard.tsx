import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Bookmark, ChevronRight, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useEstimate } from "@/hooks/useEstimate";
import { formatDate, moneyRange } from "@/lib/estimate/format";

const card = "rounded-2xl border border-border bg-card p-6 shadow-soft sm:p-7";

const Dashboard = () => {
  const { user, loading, firstName } = useAuth();
  const { setInputs } = useEstimate();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");

  const estimates = useQuery({
    queryKey: ["saved-estimates", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from("saved_estimates")
        .select("id, procedure_label, provider_name, cost_low, cost_high, is_demo, created_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .limit(3);
      if (error) throw error;
      return { recent: data, total: count ?? data.length };
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("saved_estimates").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-estimates"] });
      queryClient.invalidateQueries({ queryKey: ["saved-estimate"] });
      toast.success("Estimate removed.");
    },
    onError: () => toast.error("We couldn't remove that estimate. Please try again."),
  });

  if (loading) {
    return (
      <div className="container space-y-6 py-12" aria-busy="true" aria-label="Loading dashboard">
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login?next=%2Fdashboard" replace />;

  const start = (e: FormEvent) => {
    e.preventDefault();
    setInputs(null);
    const q = query.trim();
    navigate(q ? `/?q=${encodeURIComponent(q)}#estimate` : "/#estimate");
  };

  return (
    <div className="bg-muted/40">
      <div className="container py-10 md:py-14">
        <p className="text-sm font-medium text-teal-strong">Dashboard</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Welcome back, {firstName ?? "there"}</h1>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
          <div className="space-y-6">
            <section aria-labelledby="stat-title" className={card}>
              <div className="flex items-center gap-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary">
                  <Bookmark className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="stat-title" className="text-sm font-medium text-muted-foreground">
                    Saved estimates
                  </h2>
                  {estimates.isLoading ? (
                    <Skeleton className="mt-1 h-9 w-10" />
                  ) : (
                    <p className="text-4xl font-extrabold tabular-nums">{estimates.data?.total ?? 0}</p>
                  )}
                </div>
              </div>
            </section>

            <section aria-labelledby="start-title" className={card}>
              <h2 id="start-title" className="text-lg font-bold">
                What medical service or insurance are you looking for?
              </h2>
              <form onSubmit={start} className="mt-4 space-y-3">
                <label htmlFor="dashboard-search" className="sr-only">
                  Medical service
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    id="dashboard-search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. knee MRI, blood test, ER visit"
                    className="pl-9"
                    maxLength={80}
                  />
                </div>
                <Button type="submit" className="w-full">
                  Start Estimate
                  <ArrowRight aria-hidden="true" />
                </Button>
              </form>
            </section>
          </div>

          <section aria-labelledby="recent-title" className={card}>
            <h2 id="recent-title" className="text-lg font-bold">
              Recent estimates
            </h2>
            {estimates.isLoading ? (
              <div className="mt-5 space-y-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-20 rounded-2xl" />
                ))}
              </div>
            ) : estimates.isError ? (
              <div className="mt-5 text-sm">
                <p className="text-destructive">We couldn't load your estimates.</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => estimates.refetch()}>
                  Try again
                </Button>
              </div>
            ) : estimates.data.recent.length === 0 ? (
              <p className="mt-5 text-muted-foreground">
                You haven't saved an estimate yet. Start one and choose "Save Estimate" on the results page.
              </p>
            ) : (
              <ol className="mt-5 space-y-3">
                {estimates.data.recent.map((e, i) => (
                  <li key={e.id} className="flex items-center gap-2 rounded-2xl border border-border bg-background transition-all duration-200 hover:border-primary hover:shadow-soft">
                    <Link
                      to={`/results?id=${e.id}`}
                      className="flex min-w-0 flex-1 items-center gap-4 rounded-2xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-primary" aria-hidden="true">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 font-semibold">
                          {e.procedure_label}
                          {e.is_demo && (
                            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Sample</span>
                          )}
                        </span>
                        <span className="block truncate text-sm text-muted-foreground">
                          {e.provider_name} · {formatDate(e.created_at)}
                        </span>
                      </span>
                      <span className="text-right font-bold tabular-nums">{moneyRange(Number(e.cost_low), Number(e.cost_high))}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="mr-2 shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label={`Remove ${e.procedure_label} estimate`}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(e.id)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
