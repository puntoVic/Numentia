using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace CalculoMental.Api.Tests;

/// <summary>«Números fugaces» por HTTP, tal como lo pide la tablet.</summary>
public sealed class FugacesTests : IDisposable
{
    private readonly WebApplicationFactory<Program> _api = new();

    public void Dispose() => _api.Dispose();

    [Fact]
    public async Task Devuelve_todas_las_rondas_con_su_suma()
    {
        using var respuesta = await PedirAsync(new { cantidad = 4, rondas = 3 });
        var partida = await respuesta.Content.ReadFromJsonAsync<Partida>(TestContext.Current.CancellationToken);

        Assert.Equal(3, partida!.Rondas.Count);
        Assert.All(partida.Rondas, r => Assert.Equal((4, r.Numeros.Sum()), (r.Numeros.Count, r.Suma)));
    }

    [Theory]
    [InlineData(99, 3)]
    [InlineData(4, 0)]
    public async Task Fuera_de_los_limites_da_400(int cantidad, int rondas)
    {
        using var respuesta = await PedirAsync(new { cantidad, rondas });

        Assert.Equal(HttpStatusCode.BadRequest, respuesta.StatusCode);
    }

    private async Task<HttpResponseMessage> PedirAsync(object solicitud)
    {
        using var cliente = _api.CreateClient();
        return await cliente.PostAsJsonAsync("/api/motor/fugaces/partida", solicitud, TestContext.Current.CancellationToken);
    }

    private sealed record Partida(IReadOnlyList<Ronda> Rondas);

    private sealed record Ronda(IReadOnlyList<int> Numeros, int Suma);
}
