using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace CalculoMental.Api.Tests;

/// <summary>La misión de hoy por HTTP, tal como la pide la tablet. El JSON se escribe a mano: es el contrato.</summary>
public sealed class MisionTests : IDisposable
{
    private const string Ruta = "/api/motor/problemas/mision";

    private readonly WebApplicationFactory<Program> _api = new();

    public void Dispose() => _api.Dispose();

    [Fact]
    public async Task Devuelve_diez_ejercicios_sin_repetir_cada_uno_con_su_reto_y_su_dibujo()
    {
        var ejercicios = await PedirAsync(new
        {
            retos = new object[]
            {
                new { reto = "SumasHasta20", recientes = Array.Empty<object>() },
                new { reto = "RestasHasta50", recientes = new[] { new { nivel = 1, correcto = false, tiempoMs = 9000, respondidoEn = "2026-12-22T17:00:00.000Z" } } },
                new { reto = "Dobles" },
            },
            dominio = new[]
            {
                Dominio("suma-20-al-9", 0.97), Dominio("suma-20-al-8-o-9", 0.4), Dominio("dobles-hasta-10", 0.98), Dominio("habilidad-retirada", 0.5),
            },
        });

        Assert.Equal(10, ejercicios.Count);
        Assert.Equal(10, ejercicios.Select(e => e.Problema.Enunciado).Distinct().Count());
        Assert.Equal(["Dobles", "RestasHasta50", "SumasHasta20"], ejercicios.Select(e => e.Reto).Distinct().Order());
        Assert.All(ejercicios.Where(e => e.Reto == "RestasHasta50"), e => Assert.Equal((1, "Abstracto"), (e.Problema.Nivel, e.Apoyo)));
        Assert.All(ejercicios.Where(e => e is { Reto: "SumasHasta20", Problema.Nivel: 3 }), e => Assert.Equal("Completo", e.Apoyo));
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("""{ "retos": [] }""")]
    [InlineData("""{ "retos": null }""")]
    [InlineData("""{ "retos": [null] }""")]
    [InlineData("""{ "retos": [{ "reto": "Dobles" }] }""")]
    [InlineData("""{ "retos": [{ "reto": "Triples" }] }""")]
    [InlineData("""{ "retos": [{ "reto": "Dobles", "recientes": [null] }] }""")]
    [InlineData("""{ "retos": [{ "reto": "Dobles", "recientes": [{ "nivel": 9, "correcto": true, "tiempoMs": 1 }] }] }""")]
    [InlineData("""{ "retos": [{ "reto": "Dobles", "recientes": [{ "nivel": 1, "correcto": true, "tiempoMs": 1, "respondidoEn": "ayer" }] }] }""")]
    [InlineData("""{ "retos": [{ "reto": "Dobles" }], "dominio": [null] }""")]
    public async Task Sin_nada_practicado_o_con_datos_no_validos_da_400(string json)
    {
        using var cliente = _api.CreateClient();
        using var cuerpo = new StringContent(json, System.Text.Encoding.UTF8, "application/json");

        using var respuesta = await cliente.PostAsync(Ruta, cuerpo, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, respuesta.StatusCode);
    }

    private async Task<IReadOnlyList<Ejercicio>> PedirAsync(object solicitud)
    {
        using var cliente = _api.CreateClient();
        using var respuesta = await cliente.PostAsJsonAsync(Ruta, solicitud, TestContext.Current.CancellationToken);

        Assert.True(respuesta.IsSuccessStatusCode, await respuesta.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        return (await respuesta.Content.ReadFromJsonAsync<Mision>(TestContext.Current.CancellationToken))!.Ejercicios;
    }

    private static object Dominio(string habilidad, double probabilidad) =>
        new { habilidad, probabilidad, respuestas = 8, practicadaEn = DateTimeOffset.UtcNow.AddDays(-1) };

    // Lo que lee la tablet, con sus nombres: si el motor cambia uno, estas pruebas fallan.
    private sealed record Mision(IReadOnlyList<Ejercicio> Ejercicios);

    private sealed record Ejercicio(string Reto, string Apoyo, ProblemaLeido Problema);

    private sealed record ProblemaLeido(int A, string Operador, int B, int Resultado, string Incognita, int Nivel, string Enunciado, int RespuestaCorrecta);
}
