using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Domain.Tests.Cuentas;

public class SesionDeCuentaTests
{
    private static readonly DateTimeOffset Ahora = new(2027, 1, 10, 18, 0, 0, TimeSpan.Zero);
    private readonly SesionDeCuenta _sesion = new("1", Huellas.De("secreto"), TipoDispositivo.Android, Ahora, Ahora);

    [Fact]
    public void Vale_solo_con_su_secreto_y_mientras_se_use()
    {
        Assert.True(_sesion.Vale("secreto", Ahora.AddDays(179)));
        Assert.False(_sesion.Vale("secreto", Ahora.AddDays(180)));
        Assert.False(_sesion.Vale("Secreto", Ahora));
        Assert.False(_sesion.Vale(_sesion.Huella, Ahora));
        Assert.True((_sesion with { VistaEn = Ahora.AddDays(100) }).Vale("secreto", Ahora.AddDays(270)));
    }

    [Fact]
    public void Se_renueva_como_mucho_una_vez_al_dia()
    {
        Assert.False(_sesion.HayQueRenovar(Ahora.AddHours(23)));
        Assert.True(_sesion.HayQueRenovar(Ahora.AddHours(24)));
    }

    [Fact]
    public void La_huella_de_un_codigo_depende_de_la_clave()
    {
        Assert.Equal(Huellas.ConClave("clave", "482913"), Huellas.ConClave("clave", "482913"));
        Assert.NotEqual(Huellas.ConClave("clave", "482913"), Huellas.ConClave("otra", "482913"));
        Assert.DoesNotContain("482913", Huellas.ConClave("clave", "482913"));
    }
}
