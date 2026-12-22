using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Yarp.ReverseProxy.Forwarder;

namespace CalculoMental.Api.Tests;

/// <summary>El gateway completo en memoria, con un motor de mentira que siempre responde 200.</summary>
public sealed class LimitePeticionesTests : IDisposable
{
    private const int Rafaga = 3;
    private const string OrigenPwa = "https://pwa.test";

    private readonly WebApplicationFactory<Program> _gateway = new WebApplicationFactory<Program>().WithWebHostBuilder(web =>
    {
        web.UseSetting("LimitePeticiones:Rafaga", $"{Rafaga}");
        web.UseSetting("LimitePeticiones:PorSegundo", "1");
        web.UseSetting("Cors:OrigenesPermitidos:0", OrigenPwa);
        web.ConfigureTestServices(servicios => servicios.AddSingleton<IForwarderHttpClientFactory, MotorDeMentira>());
    });

    public void Dispose() => _gateway.Dispose();

    [Fact]
    public async Task Al_superar_la_rafaga_responde_429_y_dice_cuando_reintentar()
    {
        await AgotarAsync("203.0.113.7");

        using var rechazada = await PedirAsync("203.0.113.7");

        Assert.Equal(HttpStatusCode.TooManyRequests, rechazada.StatusCode);
        Assert.True(rechazada.Headers.RetryAfter?.Delta >= TimeSpan.FromSeconds(1));
        var problema = await rechazada.Content.ReadFromJsonAsync<ProblemDetails>(TestContext.Current.CancellationToken);
        Assert.Equal(429, problema?.Status);
    }

    [Fact]
    public async Task Cada_direccion_tiene_su_propio_limite()
    {
        await AgotarAsync("203.0.113.7");

        using var otra = await PedirAsync("198.51.100.20");

        Assert.Equal(HttpStatusCode.OK, otra.StatusCode);
    }

    [Fact]
    public async Task Inventarse_direcciones_en_la_cabecera_no_esquiva_el_limite()
    {
        await AgotarAsync("203.0.113.7");

        // Lo que manda el cliente queda delante; el ingress añade la dirección real al final.
        using var disfrazada = await PedirAsync("10.9.8.7, 203.0.113.7");

        Assert.Equal(HttpStatusCode.TooManyRequests, disfrazada.StatusCode);
    }

    [Fact]
    public async Task Pasado_un_rato_se_puede_volver_a_pedir()
    {
        await AgotarAsync("203.0.113.7");

        await Task.Delay(TimeSpan.FromSeconds(2.5), TestContext.Current.CancellationToken);

        using var respuesta = await PedirAsync("203.0.113.7");
        Assert.Equal(HttpStatusCode.OK, respuesta.StatusCode);
    }

    [Fact]
    public async Task La_pwa_puede_leer_el_rechazo_y_las_consultas_previas_de_CORS_no_gastan()
    {
        for (var i = 0; i < Rafaga * 2; i++)
        {
            using var previa = await PedirAsync("203.0.113.7", HttpMethod.Options);
            Assert.Equal(HttpStatusCode.NoContent, previa.StatusCode);
        }

        await AgotarAsync("203.0.113.7");
        using var rechazada = await PedirAsync("203.0.113.7");

        Assert.Equal(HttpStatusCode.TooManyRequests, rechazada.StatusCode);
        Assert.Equal([OrigenPwa], rechazada.Headers.GetValues("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task La_sonda_de_salud_no_tiene_limite()
    {
        for (var i = 0; i < Rafaga * 3; i++)
        {
            using var respuesta = await PedirAsync("203.0.113.7", HttpMethod.Get, "/health");
            Assert.Equal(HttpStatusCode.OK, respuesta.StatusCode);
        }
    }

    private async Task AgotarAsync(string direccion)
    {
        for (var i = 0; i < Rafaga; i++)
        {
            using var respuesta = await PedirAsync(direccion);
            Assert.Equal(HttpStatusCode.OK, respuesta.StatusCode);
        }
    }

    private async Task<HttpResponseMessage> PedirAsync(string reenviadaPor, HttpMethod? metodo = null, string ruta = "/api/motor/problemas/lote")
    {
        using var peticion = new HttpRequestMessage(metodo ?? HttpMethod.Post, ruta);
        peticion.Headers.Add("X-Forwarded-For", reenviadaPor);
        peticion.Headers.Add("Origin", OrigenPwa);
        if (metodo == HttpMethod.Options)
        {
            peticion.Headers.Add("Access-Control-Request-Method", "POST");
        }

        return await _gateway.CreateClient().SendAsync(peticion, TestContext.Current.CancellationToken);
    }

    private sealed class MotorDeMentira : IForwarderHttpClientFactory
    {
        public HttpMessageInvoker CreateClient(ForwarderHttpClientContext context) => new(new Respondedor());

        private sealed class Respondedor : HttpMessageHandler
        {
            protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
                Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent("{}") });
        }
    }
}
