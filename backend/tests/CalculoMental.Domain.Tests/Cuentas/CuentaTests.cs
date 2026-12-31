using CalculoMental.Domain.Cuentas;

namespace CalculoMental.Domain.Tests.Cuentas;

public class CuentaTests
{
    private static readonly DateTimeOffset Vista = new(2027, 1, 10, 18, 0, 0, TimeSpan.Zero);
    private readonly Cuenta _cuenta = new(new Correo("familia@ejemplo.com"), Vista, Vista, new Permiso(1, Vista));

    [Fact]
    public void Se_avisa_un_mes_antes_del_ano_sin_usarla_y_una_sola_vez()
    {
        Assert.False(_cuenta.HayQueAvisar(Vista.AddDays(335).AddTicks(-1)));
        Assert.True(_cuenta.HayQueAvisar(Vista.AddDays(335)));
        Assert.False((_cuenta with { AvisadaEn = Vista.AddDays(335) }).HayQueAvisar(Vista.AddDays(336)));
    }

    [Fact]
    public void Se_borra_cuando_ha_terminado_en_todas_partes_el_dia_que_se_le_dijo()
    {
        var avisada = _cuenta with { AvisadaEn = Vista.AddDays(335) };

        Assert.Equal(new DateOnly(2028, 1, 10), _cuenta.DiaDeBorrado(Vista.AddDays(335)));
        Assert.False(avisada.HayQueBorrar(new(2028, 1, 10, 23, 59, 59, TimeSpan.Zero)));
        Assert.True(avisada.HayQueBorrar(new(2028, 1, 11, 0, 0, 0, TimeSpan.Zero)));
    }

    [Fact]
    public void Sin_haber_avisado_no_se_borra_nunca()
    {
        Assert.False(_cuenta.HayQueBorrar(Vista.AddYears(5)));
        Assert.True(_cuenta.HayQueAvisar(Vista.AddYears(5)));
    }

    [Fact]
    public void Un_aviso_que_sale_tarde_da_el_mismo_mes_para_volver()
    {
        var tarde = Vista.AddYears(2); // 10/01/2029
        var avisada = _cuenta with { AvisadaEn = tarde };

        Assert.Equal(new DateOnly(2029, 2, 9), _cuenta.DiaDeBorrado(tarde));
        Assert.False(avisada.HayQueBorrar(tarde.AddDays(30)));
        Assert.True(avisada.HayQueBorrar(tarde.AddDays(31)));
    }

    [Fact]
    public void Si_alguien_vuelve_el_aviso_deja_de_contar_y_todo_empieza_otra_vez()
    {
        var vuelve = _cuenta with { AvisadaEn = Vista.AddDays(335), VistaEn = Vista.AddDays(350) };

        Assert.False(vuelve.HayQueBorrar(Vista.AddDays(500)));
        Assert.False(vuelve.HayQueAvisar(Vista.AddDays(500)));
        Assert.True(vuelve.HayQueAvisar(Vista.AddDays(350 + 335)));
        Assert.False(vuelve.HayQueBorrar(Vista.AddDays(350 + 400)));
    }
}
