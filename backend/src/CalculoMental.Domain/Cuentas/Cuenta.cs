namespace CalculoMental.Domain.Cuentas;

/// <summary>La cuenta de una familia. Es del adulto: de los niños no hay aquí ni nombre ni edad.</summary>
/// <param name="VistaEn">Último día que se usó, para borrar las que nadie usa.</param>
/// <param name="Permiso">Qué texto aceptó y cuándo.</param>
public sealed record Cuenta(Correo Correo, DateTimeOffset CreadaEn, DateTimeOffset VistaEn, Permiso Permiso)
{
    public string Familia => Correo.Familia;
}

/// <param name="Version">El número del texto que se le enseñó. Sube cuando cambia lo que se guarda o para qué.</param>
public sealed record Permiso(int Version, DateTimeOffset AceptadoEn)
{
    public const int UltimaVersion = 1;
}
