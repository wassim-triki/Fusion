using EY.HRPlatform.CoreHR.Features.CompanyImport;

namespace EY.HRPlatform.CoreHR.Tests.Features.CompanyImport;

/// <summary>French unit sheets read as units (B-567): an "Organigramme" with Code, Libellé, Rattachement, Niveau.</summary>
public sealed class CompanyImportFieldsTests
{
    [Fact]
    public void A_french_unit_sheet_reads_as_units_with_its_columns()
    {
        string[] headers = ["Code", "Libellé", "Rattachement", "Niveau"];

        Assert.Equal(CompanyImportKind.Units, CompanyImportFields.Recognise(headers));
        Assert.Equal((CompanyImportFields.UnitCode, CompanyImportReadingOrigin.Rules), CompanyImportFields.Read(CompanyImportKind.Units, "Code"));
        Assert.Equal((CompanyImportFields.UnitName, CompanyImportReadingOrigin.Rules), CompanyImportFields.Read(CompanyImportKind.Units, "Libellé"));
        Assert.Equal((CompanyImportFields.ParentUnit, CompanyImportReadingOrigin.Rules), CompanyImportFields.Read(CompanyImportKind.Units, "Rattachement"));
        Assert.Equal((CompanyImportFields.UnitType, CompanyImportReadingOrigin.Weak), CompanyImportFields.Read(CompanyImportKind.Units, "Niveau"));
    }

    [Fact]
    public void A_french_people_sheet_still_reads_as_people()
    {
        string[] headers = ["Matricule", "Prénom", "Nom", "Poste", "Service", "Responsable", "Niveau"];

        Assert.Equal(CompanyImportKind.People, CompanyImportFields.Recognise(headers));
        Assert.Equal((CompanyImportFields.Unit, CompanyImportReadingOrigin.Rules), CompanyImportFields.Read(CompanyImportKind.People, "Service"));
        Assert.Equal((CompanyImportFields.JobLevel, CompanyImportReadingOrigin.Rules), CompanyImportFields.Read(CompanyImportKind.People, "Niveau"));
    }
}
