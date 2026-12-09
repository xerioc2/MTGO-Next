using Microsoft.AspNetCore.Builder;
using MtgoNext.Data;
using MtgoNext.Domain;

namespace MtgoNext.Host.Multiplayer;

public sealed record LocalLeagueCourse(Guid Id,int ProtocolVersion,Guid LeagueId,long ExpectedRevision,Guid DeckId,long DeckRevision);
public static class LeagueClientEndpoints {
 public static void Map(WebApplication app){
  app.MapGet("/api/leagues",(MultiplayerClient r,CancellationToken ct)=>r.Get<LeagueDirectory>("v1/leagues",ct));
  app.MapGet("/api/leagues/{id:guid}",(Guid id,MultiplayerClient r,CancellationToken ct)=>r.Get<LeagueView>($"v1/leagues/{id}",ct));
  app.MapPost("/api/leagues/create",(LeagueCreate body,MultiplayerClient r,CancellationToken ct)=>r.Post<LeagueResponse>("v1/leagues/create",body,ct));
  app.MapPost("/api/leagues/season",(LeagueSeasonCreate body,MultiplayerClient r,CancellationToken ct)=>r.Post<LeagueResponse>("v1/leagues/season",body,ct));
  app.MapPost("/api/leagues/join",(LeagueJoin body,MultiplayerClient r,CancellationToken ct)=>r.Post<LeagueResponse>("v1/leagues/join",body,ct));
  app.MapPost("/api/leagues/control",(LeagueCommand body,MultiplayerClient r,CancellationToken ct)=>r.Post<LeagueResponse>("v1/leagues/control",body,ct));
  app.MapPost("/api/leagues/course",(LocalLeagueCourse body,LocalStore store,MultiplayerClient r,CancellationToken ct)=>{
   var deck=store.ReadLibrary().Decks.SingleOrDefault(d=>d.Id==body.DeckId&&d.Revision==body.DeckRevision)??throw new ArgumentException("Your saved deck changed. Reload before starting the course.");
   var entries=deck.Entries.Select(e=>{var c=store.Get(e.CardId)??throw new InvalidDataException("Saved printing missing");return new EngineDeckEntry(c.Name,c.SetCode,c.CollectorNumber,e.Quantity,e.Sideboard,DeckRoles.Region(e));}).ToArray();
   return r.Post<LeagueResponse>("v1/leagues/course",new LeagueCourseStart(body.Id,body.ProtocolVersion,body.LeagueId,body.ExpectedRevision,new(deck.Id,deck.Revision,entries)),ct);
  });
  app.MapGet("/api/profiles/me",(MultiplayerClient r,CancellationToken ct)=>r.Get<PlayerProfileView>("v1/profiles/me",ct));
  app.MapGet("/api/profiles/{id:guid}",(Guid id,MultiplayerClient r,CancellationToken ct)=>r.Get<PlayerProfileView>($"v1/profiles/{id}",ct));
  app.MapPost("/api/profiles",(ProfileCommand body,MultiplayerClient r,CancellationToken ct)=>r.Post<LeagueResponse>("v1/profiles",body,ct));
 }
}
